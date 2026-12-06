import Foundation
import PDFKit
import Vision
import UIKit
import Compression

struct ExtractedDocumentResult {
    let fileName: String
    let kind: String
    let sizeBytes: Int
    let detail: String
    let text: String
}

enum DocumentScannerService {
    static func extractFromFileURL(_ url: URL) async throws -> ExtractedDocumentResult {
        let accessed = url.startAccessingSecurityScopedResource()
        defer {
            if accessed { url.stopAccessingSecurityScopedResource() }
        }

        let data = try Data(contentsOf: url)
        let fileName = url.lastPathComponent
        let ext = url.pathExtension.lowercased()
        let sizeBytes = data.count

        switch ext {
        case "pdf":
            let (text, pages) = extractPDFText(from: data)
            return ExtractedDocumentResult(
                fileName: fileName,
                kind: "pdf",
                sizeBytes: sizeBytes,
                detail: "\(pages) page\(pages == 1 ? "" : "s")",
                text: text
            )
        case "png", "jpg", "jpeg", "heic", "webp":
            if let image = UIImage(data: data) {
                let text = try await recognizeTextInImage(image)
                return ExtractedDocumentResult(
                    fileName: fileName,
                    kind: "image",
                    sizeBytes: sizeBytes,
                    detail: "Vision OCR Scan",
                    text: text
                )
            }
            throw NSError(domain: "ScholiaScanner", code: -1, userInfo: [NSLocalizedDescriptionKey: "Unable to decode image file."])
        case "docx", "pptx", "xlsx":
            let xmlText = extractOfficeZipText(from: data, ext: ext)
            return ExtractedDocumentResult(
                fileName: fileName,
                kind: ext,
                sizeBytes: sizeBytes,
                detail: ext.uppercased() + " Document",
                text: xmlText
            )
        default:
            let plain = String(data: data, encoding: .utf8)
                ?? String(data: data, encoding: .ascii)
                ?? ""
            return ExtractedDocumentResult(
                fileName: fileName,
                kind: ext.isEmpty ? "txt" : ext,
                sizeBytes: sizeBytes,
                detail: "Text Document",
                text: plain
            )
        }
    }

    static func extractPDFText(from data: Data) -> (String, Int) {
        guard let pdf = PDFDocument(data: data) else {
            return ("", 0)
        }
        var chunks: [String] = []
        let count = pdf.pageCount
        for i in 0..<count {
            if let page = pdf.page(at: i), let pageText = page.string?.trimmingCharacters(in: .whitespacesAndNewlines), !pageText.isEmpty {
                chunks.append(pageText)
            }
        }
        return (chunks.joined(separator: "\n\n"), count)
    }

    static func recognizeTextInImage(_ image: UIImage) async throws -> String {
        guard let cgImage = image.cgImage else {
            return ""
        }
        return try await withCheckedThrowingContinuation { continuation in
            let request = VNRecognizeTextRequest { req, err in
                if let err {
                    continuation.resume(throwing: err)
                    return
                }
                let observations = (req.results as? [VNRecognizedTextObservation]) ?? []
                let lines = observations.compactMap { $0.topCandidates(1).first?.string }
                continuation.resume(returning: lines.joined(separator: "\n"))
            }
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = true

            let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
            do {
                try handler.perform([request])
            } catch {
                continuation.resume(throwing: error)
            }
        }
    }

    static func extractOfficeZipText(from data: Data, ext: String) -> String {
        var extractedSegments: [String] = []
        let bytes = [UInt8](data)
        var index = 0
        let limit = bytes.count

        while index + 30 <= limit {
            // Local file header signature 0x04034b50
            if bytes[index] == 0x50 && bytes[index + 1] == 0x4B && bytes[index + 2] == 0x03 && bytes[index + 3] == 0x04 {
                let method = UInt16(bytes[index + 8]) | (UInt16(bytes[index + 9]) << 8)
                let compSize = Int(UInt32(bytes[index + 18]) | (UInt32(bytes[index + 19]) << 8) | (UInt32(bytes[index + 20]) << 16) | (UInt32(bytes[index + 21]) << 24))
                let uncompSize = Int(UInt32(bytes[index + 22]) | (UInt32(bytes[index + 23]) << 8) | (UInt32(bytes[index + 24]) << 16) | (UInt32(bytes[index + 25]) << 24))
                let nameLen = Int(UInt16(bytes[index + 26]) | (UInt16(bytes[index + 27]) << 8))
                let extraLen = Int(UInt16(bytes[index + 28]) | (UInt16(bytes[index + 29]) << 8))
                let headerEnd = index + 30 + nameLen + extraLen
                guard headerEnd <= limit else { break }

                let nameData = Data(bytes[(index + 30)..<(index + 30 + nameLen)])
                let entryName = String(data: nameData, encoding: .utf8) ?? ""
                let payloadEnd = min(limit, headerEnd + max(0, compSize))

                let isRelevantXML = entryName.hasSuffix(".xml") && (
                    entryName.contains("word/document") ||
                    entryName.contains("ppt/slides/slide") ||
                    entryName.contains("xl/sharedStrings")
                )

                if isRelevantXML && payloadEnd > headerEnd {
                    let compressedSlice = Data(bytes[headerEnd..<payloadEnd])
                    if method == 0 {
                        if let xml = String(data: compressedSlice, encoding: .utf8) {
                            extractedSegments.append(stripXMLTags(xml))
                        }
                    } else if method == 8 {
                        let targetCapacity = max(uncompSize * 2, compressedSlice.count * 6, 65536)
                        var dstBuffer = [UInt8](repeating: 0, count: targetCapacity)
                        let decodedCount = compressedSlice.withUnsafeBytes { srcPtr -> Int in
                            guard let base = srcPtr.bindMemory(to: UInt8.self).baseAddress else { return 0 }
                            return compression_decode_buffer(&dstBuffer, targetCapacity, base, compressedSlice.count, nil, COMPRESSION_ZLIB)
                        }
                        if decodedCount > 0 {
                            let xmlData = Data(dstBuffer.prefix(decodedCount))
                            if let xml = String(data: xmlData, encoding: .utf8) {
                                extractedSegments.append(stripXMLTags(xml))
                            }
                        }
                    }
                }
                index = max(index + 4, payloadEnd)
            } else {
                index += 1
            }
        }

        let combined = extractedSegments.joined(separator: "\n")
        if !combined.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return combined
        }
        return "Imported \(ext.uppercased()) academic document ready for synthesis."
    }

    private static func stripXMLTags(_ xml: String) -> String {
        var result = ""
        var insideTag = false
        for ch in xml {
            if ch == "<" {
                insideTag = true
                result.append(" ")
            } else if ch == ">" {
                insideTag = false
            } else if !insideTag {
                result.append(ch)
            }
        }
        return result
            .replacingOccurrences(of: "&amp;", with: "&")
            .replacingOccurrences(of: "&lt;", with: "<")
            .replacingOccurrences(of: "&gt;", with: ">")
            .replacingOccurrences(of: "&quot;", with: "\"")
            .replacingOccurrences(of: "&#39;", with: "'")
            .components(separatedBy: .whitespacesAndNewlines)
            .filter { !$0.isEmpty }
            .joined(separator: " ")
    }
}
