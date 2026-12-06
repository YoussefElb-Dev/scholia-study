import SwiftUI
import UniformTypeIdentifiers
import PhotosUI

struct UploadScanSheet: View {
    @EnvironmentObject var store: ScholiaStore
    @Environment(\.dismiss) private var dismiss

    @State private var deckTitle: String = ""
    @State private var deckSubject: String = "Biology"
    @State private var rawNotesText: String = ""
    @State private var attachedSources: [SourceFileMeta] = []
    @State private var showFileImporter: Bool = false
    @State private var selectedPhotoItem: PhotosPickerItem? = nil
    @State private var isExtracting: Bool = false
    @State private var extractionMessage: String? = nil

    private let subjectPresets = ["Biology", "Macroeconomics", "Neuroscience", "Chemistry", "Physics", "Computer Science", "History", "Medicine"]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    SectionEyebrowHeader(
                        eyebrow: "Multi-Format Document Intake",
                        title: "Drop, Scan, or Paste Notes",
                        subtitle: "Extract text natively via PDFKit, Vision OCR, or Office XML and synthesize a complete interactive study deck."
                    )

                    // Native File Picker & Vision Photo OCR Row
                    HStack(spacing: 10) {
                        Button {
                            showFileImporter = true
                            ScholiaHaptics.light()
                        } label: {
                            VStack(spacing: 8) {
                                Image(systemName: "doc.badge.plus")
                                    .font(.system(size: 22, weight: .semibold))
                                    .foregroundColor(ScholiaTheme.champagne)
                                Text("Import Document")
                                    .font(ScholiaTheme.editorialHeading(15))
                                    .foregroundColor(ScholiaTheme.ivory)
                                Text("PDF · DOCX · PPTX · TXT")
                                    .font(ScholiaTheme.monoFont(10))
                                    .foregroundColor(ScholiaTheme.muted)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 16)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(ScholiaTheme.champagne.opacity(0.5), lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)

                        PhotosPicker(selection: $selectedPhotoItem, matching: .images) {
                            VStack(spacing: 8) {
                                Image(systemName: "camera.viewfinder")
                                    .font(.system(size: 22, weight: .semibold))
                                    .foregroundColor(ScholiaTheme.emerald)
                                Text("Scan Photo OCR")
                                    .font(ScholiaTheme.editorialHeading(15))
                                    .foregroundColor(ScholiaTheme.ivory)
                                Text("Apple Vision Text OCR")
                                    .font(ScholiaTheme.monoFont(10))
                                    .foregroundColor(ScholiaTheme.muted)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 16)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(ScholiaTheme.emerald.opacity(0.5), lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }

                    if isExtracting {
                        HStack(spacing: 10) {
                            ProgressView().tint(ScholiaTheme.champagne)
                            Text("Extracting text natively...")
                                .font(ScholiaTheme.monoFont(12))
                                .foregroundColor(ScholiaTheme.champagne)
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }

                    if let msg = extractionMessage {
                        Text(msg)
                            .font(ScholiaTheme.monoFont(11, weight: .semibold))
                            .foregroundColor(ScholiaTheme.emerald)
                    }

                    if !attachedSources.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("ATTACHED FILES (\(attachedSources.count))")
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(ScholiaTheme.champagne)
                            ForEach(attachedSources) { src in
                                HStack {
                                    Image(systemName: "checkmark.seal.fill")
                                        .foregroundColor(ScholiaTheme.emerald)
                                    Text(src.name)
                                        .font(ScholiaTheme.bodyFont(13, weight: .medium))
                                        .foregroundColor(ScholiaTheme.ivory)
                                    Spacer()
                                    Text(src.detail ?? src.kind.uppercased())
                                        .font(ScholiaTheme.monoFont(10))
                                        .foregroundColor(ScholiaTheme.muted)
                                }
                                .padding(10)
                                .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                            }
                        }
                    }

                    // Deck Title & Subject
                    VStack(alignment: .leading, spacing: 10) {
                        Text("STUDY DECK TITLE")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        TextField("e.g. Molecular Genetics & Replication", text: $deckTitle)
                            .font(ScholiaTheme.bodyFont(14))
                            .foregroundColor(ScholiaTheme.ivory)
                            .padding(12)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .stroke(ScholiaTheme.hairline, lineWidth: 1)
                            )

                        Text("SUBJECT DOMAIN")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(subjectPresets, id: \.self) { subj in
                                    let active = deckSubject == subj
                                    Button {
                                        deckSubject = subj
                                        ScholiaHaptics.light()
                                    } label: {
                                        Text(subj)
                                            .font(ScholiaTheme.monoFont(11, weight: .semibold))
                                            .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                                            .padding(.horizontal, 11)
                                            .padding(.vertical, 7)
                                            .background(
                                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                                    .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surface)
                                            )
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }

                    // Extracted or Pasted Text Editor
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text("EXTRACTED DOCUMENT TEXT / LECTURE NOTES")
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(ScholiaTheme.champagne)
                            Spacer()
                            Text("\(rawNotesText.count) chars")
                                .font(ScholiaTheme.monoFont(10))
                                .foregroundColor(ScholiaTheme.muted)
                        }

                        TextEditor(text: $rawNotesText)
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.ivory)
                            .scrollContentBackground(.hidden)
                            .frame(minHeight: 150)
                            .padding(10)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 11, style: .continuous)
                                    .stroke(ScholiaTheme.hairline, lineWidth: 1)
                            )
                    }

                    Button {
                        Task {
                            let finalTitle = deckTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                                ? (attachedSources.first?.name.replacingOccurrences(of: ".pdf", with: "") ?? "Synthesized Study Unit")
                                : deckTitle
                            await store.generateStudySet(
                                title: finalTitle,
                                subject: deckSubject,
                                text: rawNotesText,
                                sources: attachedSources
                            )
                            dismiss()
                        }
                    } label: {
                        HStack {
                            Spacer()
                            if store.isGeneratingDeck {
                                ProgressView().tint(ScholiaTheme.canvas)
                            }
                            Text(store.isGeneratingDeck ? "Synthesizing Full Study Suite..." : "Synthesize Interactive Study Suite")
                                .font(ScholiaTheme.bodyFont(15, weight: .semibold))
                                .foregroundColor(ScholiaTheme.canvas)
                            Spacer()
                        }
                        .padding(.vertical, 15)
                        .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .disabled(rawNotesText.trimmingCharacters(in: .whitespacesAndNewlines).count < 20 || store.isGeneratingDeck)
                }
                .padding(16)
            }
            .background(ScholiaTheme.canvas)
            .fileImporter(
                isPresented: $showFileImporter,
                allowedContentTypes: [.pdf, .plainText, .image, .data, .item],
                allowsMultipleSelection: true
            ) { result in
                handleFileImport(result)
            }
            .onChange(of: selectedPhotoItem) { newItem in
                guard let newItem else { return }
                Task { await handlePhotoOCR(newItem) }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .foregroundColor(ScholiaTheme.champagne)
                }
            }
        }
    }

    private func handleFileImport(_ result: Result<[URL], Error>) {
        guard case .success(let urls) = result else { return }
        isExtracting = true
        Task {
            for url in urls {
                if let extracted = try? await DocumentScannerService.extractFromFileURL(url) {
                    attachedSources.append(
                        SourceFileMeta(
                            id: UUID().uuidString,
                            name: extracted.fileName,
                            kind: extracted.kind,
                            sizeBytes: extracted.sizeBytes,
                            detail: extracted.detail
                        )
                    )
                    if deckTitle.isEmpty {
                        deckTitle = url.deletingPathExtension().lastPathComponent.replacingOccurrences(of: "_", with: " ")
                    }
                    if !extracted.text.isEmpty {
                        rawNotesText += (rawNotesText.isEmpty ? "" : "\n\n") + extracted.text
                    }
                    extractionMessage = "Extracted \(extracted.text.count) characters from \(extracted.fileName)"
                    ScholiaHaptics.success()
                }
            }
            isExtracting = false
        }
    }

    private func handlePhotoOCR(_ item: PhotosPickerItem) async {
        isExtracting = true
        defer { isExtracting = false }
        if let data = try? await item.loadTransferable(type: Data.self),
           let image = UIImage(data: data),
           let ocrText = try? await DocumentScannerService.recognizeTextInImage(image) {
            attachedSources.append(
                SourceFileMeta(
                    id: UUID().uuidString,
                    name: "Vision_Scan_\(attachedSources.count + 1).jpg",
                    kind: "image",
                    sizeBytes: data.count,
                    detail: "Apple Vision OCR"
                )
            )
            if deckTitle.isEmpty {
                deckTitle = "Scanned Lecture Notes"
            }
            rawNotesText += (rawNotesText.isEmpty ? "" : "\n\n") + ocrText
            extractionMessage = "Apple Vision OCR recognized \(ocrText.count) characters."
            ScholiaHaptics.success()
        }
    }
}
