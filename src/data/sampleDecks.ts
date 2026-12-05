import type { StudyDeck } from '../types/study';

export const SAMPLE_DECKS: StudyDeck[] = [
  {
    id: 'deck_biology_exam_sample',
    title: 'Cellular Bioenergetics & Genetics',
    subject: 'Biology',
    createdAt: '2026-12-05T10:00:00.000Z',
    estimatedMinutes: 18,
    providerUsed: 'Curated Sample Deck',
    sources: [
      {
        id: 'src_bio_pdf',
        name: 'Biology_Exam.pdf',
        kind: 'pdf',
        sizeBytes: 1482900,
        detail: '24 pages',
      },
    ],
    sourceTextSnippet:
      'Cellular respiration harvests chemical energy from glucose through glycolysis, pyruvate oxidation, the citric acid cycle, and oxidative phosphorylation. Chemiosmosis couples proton motive force across the inner mitochondrial membrane to ATP synthase. DNA replication is semiconservative, proceeding 5-prime to 3-prime via DNA polymerase III with leading and lagging strands (Okazaki fragments). Gene expression moves from transcription (RNA polymerase) to mRNA processing (5-prime cap, poly-A tail, splicing) and translation at ribosomes.',
    executiveSummary:
      'This review unit synthesizes how eukaryotic cells convert biochemical energy via mitochondrial chemiosmosis and preserve heritable information through semiconservative DNA replication and regulated gene expression.',
    keyTakeaways: [
      'Glycolysis occurs in the cytosol without oxygen and nets 2 ATP and 2 NADH per glucose molecule.',
      'Oxidative phosphorylation generates roughly 26–28 ATP per glucose by coupling electron transport to a proton gradient across the inner mitochondrial membrane.',
      'DNA polymerase synthesizes exclusively in the 5′ → 3′ direction, requiring discontinuous Okazaki fragments on the lagging strand.',
      'Eukaryotic pre-mRNA undergoes 5′ capping, 3′ polyadenylation, and spliceosome-mediated intron removal before nuclear export.',
      'Negative feedback and allosteric inhibition (such as ATP inhibiting phosphofructokinase) continuously match metabolic throughput to cellular energy demand.',
    ],
    studyGuide: [
      {
        id: 'sec-bio-1',
        title: 'Metabolic Pathways & Glycolysis',
        tag: 'Core Process',
        summary:
          'Glycolysis splits six-carbon glucose into two three-carbon pyruvate molecules in the cytosol, investing 2 ATP to yield 4 ATP gross (2 net) and 2 NADH.',
        bullets: [
          'Occurs in the cytosol in both aerobic and anaerobic organisms.',
          'Phosphofructokinase (PFK) acts as the primary allosteric pacemaker enzyme.',
          'Under anaerobic conditions, fermentation regenerates NAD+ so glycolysis can continue.',
        ],
        keyTerms: [
          { term: 'Substrate-Level Phosphorylation', definition: 'Direct enzymatic transfer of a phosphate group from a substrate to ADP to form ATP.' },
          { term: 'Phosphofructokinase', definition: 'Key regulatory enzyme of glycolysis inhibited by high ATP and citrate levels.' },
        ],
        subtopics: [
          {
            id: 'sub-bio-1a',
            title: 'Energy Investment & Payoff Phases',
            tag: 'Mechanism',
            detail: 'Steps 1–5 consume 2 ATP to destabilize glucose; steps 6–10 yield 4 ATP and 2 NADH.',
          },
          {
            id: 'sub-bio-1b',
            title: 'Fermentation Pathways',
            tag: 'Anaerobic',
            detail: 'Lactic acid and alcoholic fermentation oxidize NADH back to NAD+ without entering mitochondria.',
          },
        ],
      },
      {
        id: 'sec-bio-2',
        title: 'Oxidative Phosphorylation & Chemiosmosis',
        tag: 'Bioenergetics',
        summary:
          'High-energy electrons from NADH and FADH2 flow down the inner mitochondrial membrane electron transport chain to oxygen, pumping protons into the intermembrane space.',
        bullets: [
          'Complexes I, III, and IV actively pump H+ ions to build the proton-motive force.',
          'Molecular oxygen serves as the terminal electron acceptor, forming water.',
          'ATP synthase harnesses downhill proton flow through its rotor to phosphorylate ADP.',
        ],
        keyTerms: [
          { term: 'Chemiosmosis', definition: 'Coupling of an electrochemical proton gradient across a membrane to drive ATP synthesis.' },
          { term: 'Cristae', definition: 'Folds of the inner mitochondrial membrane that maximize surface area for electron transport.' },
        ],
        subtopics: [
          {
            id: 'sub-bio-2a',
            title: 'Proton-Motive Force',
            tag: 'Gradient',
            detail: 'Combines both the chemical pH difference and electrical charge gradient across the inner membrane.',
          },
        ],
      },
      {
        id: 'sec-bio-3',
        title: 'Semiconservative DNA Replication',
        tag: 'Molecular Genetics',
        summary:
          'Each parental DNA strand serves as a template for a complementary daughter strand, coordinated by helicase, primase, DNA polymerase III, and DNA ligase.',
        bullets: [
          'Helicase unwinds the double helix at the replication fork while topoisomerase relieves supercoiling.',
          'Leading strand synthesis is continuous toward the fork; lagging strand synthesis forms Okazaki fragments.',
          'DNA polymerase I replaces RNA primers with DNA nucleotides, and ligase seals sugar-phosphate nicks.',
        ],
        keyTerms: [
          { term: 'Okazaki Fragments', definition: 'Short discontinuously synthesized DNA segments built on the lagging strand.' },
          { term: 'Topoisomerase', definition: 'Enzyme that cuts and rejoins DNA ahead of the replication fork to relieve torsional strain.' },
        ],
        subtopics: [
          {
            id: 'sub-bio-3a',
            title: 'Proofreading & Mismatch Repair',
            tag: 'Fidelity',
            detail: '3′ → 5′ exonuclease activity of DNA polymerase reduces replication error rates to roughly 1 in 10^9 base pairs.',
          },
        ],
      },
      {
        id: 'sec-bio-4',
        title: 'Transcription & RNA Processing',
        tag: 'Gene Expression',
        summary:
          'RNA polymerase II synthesizes pre-mRNA from a DNA template strand; eukaryotic transcripts are capped, polyadenylated, and spliced before ribosome translation.',
        bullets: [
          'Transcription factors bind the TATA box promoter to recruit RNA polymerase II.',
          'Spliceosomes excise noncoding introns and ligate coding exons; alternative splicing diversifies proteomes.',
          'Mature mRNA exits nuclear pores to meet tRNA anticodons at cytosolic or rough ER ribosomes.',
        ],
        keyTerms: [
          { term: 'Alternative Splicing', definition: 'Regulated selection of different exon combinations to produce multiple proteins from one gene.' },
          { term: 'Anticodon', definition: 'Three-nucleotide sequence on tRNA that base-pairs with a complementary mRNA codon.' },
        ],
      },
    ],
    mcqs: [
      {
        id: 'q-bio-1',
        question: 'Which enzyme functions as the primary allosteric pacemaker of glycolysis and is inhibited when cellular ATP and citrate levels are high?',
        options: [
          'Hexokinase II',
          'Phosphofructokinase (PFK)',
          'Pyruvate dehydrogenase',
          'ATP synthase',
        ],
        correctIndex: 1,
        explanation:
          'Phosphofructokinase catalyzes the committed third step of glycolysis. Elevated ATP and citrate bind allosteric inhibitory sites on PFK to slow glucose breakdown when energy reserves are abundant.',
        topicTag: 'Metabolic Pathways & Glycolysis',
        difficulty: 'Core',
      },
      {
        id: 'q-bio-2',
        question: 'During aerobic cellular respiration, what is the direct role of molecular oxygen (O2) in the inner mitochondrial membrane?',
        options: [
          'Directly phosphorylating ADP inside the matrix',
          'Splitting glucose into two pyruvate molecules',
          'Acting as the final electron acceptor at Complex IV to form water',
          'Pumping NADH across the outer mitochondrial membrane',
        ],
        correctIndex: 2,
        explanation:
          'Oxygen sits at the bottom of the electron transport chain because of its high electronegativity, accepting spent electrons and protons at Complex IV to yield H2O and keep electron flow moving.',
        topicTag: 'Oxidative Phosphorylation & Chemiosmosis',
        difficulty: 'Core',
      },
      {
        id: 'q-bio-3',
        question: 'Why must the lagging strand be synthesized discontinuously as Okazaki fragments during DNA replication?',
        options: [
          'Helicase only unwinds one side of the parent helix at a time',
          'DNA polymerase can only add nucleotides to a free 3′-OH end (5′ → 3′ synthesis)',
          'RNA primase cannot attach to the antiparallel template strand',
          'DNA ligase blocks continuous polymerization near the origin',
        ],
        correctIndex: 1,
        explanation:
          'Because the two DNA strands are antiparallel and DNA polymerase strictly elongates 5′ → 3′, the strand oriented away from the moving replication fork must be repeatedly primed and built in short fragments.',
        topicTag: 'Semiconservative DNA Replication',
        difficulty: 'Applied',
      },
      {
        id: 'q-bio-4',
        question: 'If a chemical uncoupler makes the inner mitochondrial membrane freely permeable to H+ ions, what happens immediately to ATP synthesis and oxygen consumption?',
        options: [
          'Both ATP synthesis and oxygen consumption drop to zero',
          'ATP synthesis drops sharply while electron transport and O2 consumption continue or increase',
          'ATP synthesis increases because protons move faster into the matrix',
          'Glycolysis halts immediately inside the mitochondrial matrix',
        ],
        correctIndex: 1,
        explanation:
          'Uncouplers dissipate the proton-motive force as heat instead of channeling H+ through ATP synthase. ATP production collapses, while the electron transport chain runs faster without back-pressure.',
        topicTag: 'Oxidative Phosphorylation & Chemiosmosis',
        difficulty: 'Synthesis',
      },
      {
        id: 'q-bio-5',
        question: 'Which post-transcriptional modification enables a single eukaryotic gene to encode several structurally distinct protein isoforms?',
        options: [
          'Addition of the 5′ methylguanosine cap',
          'Alternative RNA splicing of exons',
          'Attachment of the 3′ poly-A tail',
          'Proofreading by DNA polymerase I',
        ],
        correctIndex: 1,
        explanation:
          'Alternative splicing selectively includes or skips specific exons during pre-mRNA maturation, allowing different cell types to translate related but functionally tailored proteins from one gene.',
        topicTag: 'Transcription & RNA Processing',
        difficulty: 'Applied',
      },
      {
        id: 'q-bio-6',
        question: 'What is the essential metabolic purpose of lactic acid fermentation in skeletal muscle cells during intense anaerobic exertion?',
        options: [
          'To generate 32 ATP directly from pyruvate',
          'To oxidize NADH back to NAD+ so glycolysis can continue producing ATP',
          'To convert carbon dioxide back into glucose',
          'To activate the citric acid cycle without mitochondria',
        ],
        correctIndex: 1,
        explanation:
          'Glycolysis requires a continuous supply of oxidized NAD+ as an electron acceptor. Fermentation transfers electrons from NADH onto pyruvate, regenerating NAD+ so substrate-level ATP generation persists.',
        topicTag: 'Metabolic Pathways & Glycolysis',
        difficulty: 'Core',
      },
    ],
    lineMatchRounds: [
      {
        id: 'match-bio-1',
        title: 'Round 1 — Bioenergetic Machinery',
        subtitle: 'Connect each metabolic term on the left to its exact functional definition on the right.',
        pairs: [
          { id: 'mb-1', term: 'Chemiosmosis', definition: 'Uses a transmembrane H+ gradient to drive ATP synthase.' },
          { id: 'mb-2', term: 'Glycolysis', definition: 'Cytosolic pathway splitting glucose into two pyruvate molecules.' },
          { id: 'mb-3', term: 'Cristae', definition: 'Inner mitochondrial folds expanding surface area for electron transport.' },
          { id: 'mb-4', term: 'Phosphofructokinase', definition: 'Allosteric pacemaker enzyme inhibited by abundant ATP and citrate.' },
          { id: 'mb-5', term: 'Fermentation', definition: 'Anaerobic process regenerating NAD+ from NADH without an ETC.' },
        ],
      },
      {
        id: 'match-bio-2',
        title: 'Round 2 — Replication & Expression',
        subtitle: 'Match each molecular genetics enzyme or structure to its role in the cell.',
        pairs: [
          { id: 'mb-6', term: 'Helicase', definition: 'Unwinds the parental DNA double helix at the replication fork.' },
          { id: 'mb-7', term: 'Okazaki Fragments', definition: 'Short DNA segments synthesized discontinuously on the lagging strand.' },
          { id: 'mb-8', term: 'DNA Ligase', definition: 'Seals phosphodiester nicks between adjacent newly built DNA fragments.' },
          { id: 'mb-9', term: 'Spliceosome', definition: 'Ribonucleoprotein complex excising introns and joining exons in pre-mRNA.' },
          { id: 'mb-10', term: 'Topoisomerase', definition: 'Relieves torsional supercoiling stress ahead of the replication fork.' },
        ],
      },
    ],
    flashcards: [
      {
        id: 'fc-bio-1',
        front: 'Net ATP & NADH yield of Glycolysis per glucose',
        back: '2 net ATP (4 produced, 2 invested) and 2 NADH, plus 2 pyruvate molecules in the cytosol.',
        hint: 'Occurs before pyruvate enters the mitochondrion.',
        topicTag: 'Glycolysis',
      },
      {
        id: 'fc-bio-2',
        front: 'Terminal electron acceptor of Oxidative Phosphorylation',
        back: 'Molecular oxygen (O2), which combines with electrons and H+ at Complex IV to form water (H2O).',
        hint: 'Why aerobic organisms must breathe.',
        topicTag: 'Bioenergetics',
      },
      {
        id: 'fc-bio-3',
        front: 'Direction of DNA Polymerase synthesis',
        back: 'Strictly 5′ → 3′, adding incoming dNTPs only to an exposed 3′-hydroxyl group.',
        hint: 'Creates leading vs. lagging strand asymmetry.',
        topicTag: 'Replication',
      },
      {
        id: 'fc-bio-4',
        front: 'Three major eukaryotic pre-mRNA processing steps',
        back: '1) 5′ 7-methylguanosine cap, 2) 3′ poly-A tail, and 3) intron removal / exon splicing via the spliceosome.',
        hint: 'Happens inside the nucleus before export.',
        topicTag: 'Gene Expression',
      },
      {
        id: 'fc-bio-5',
        front: 'Role of Topoisomerase at the replication fork',
        back: 'Temporarily nicks, swivels, and reseals DNA strands ahead of helicase to relieve supercoiling strain.',
        hint: 'Prevents the helix from tangling tight.',
        topicTag: 'Replication',
      },
      {
        id: 'fc-bio-6',
        front: 'What is the Proton-Motive Force?',
        back: 'The stored electrochemical energy of H+ accumulated in the mitochondrial intermembrane space that powers ATP synthase.',
        hint: 'Both pH gradient and voltage difference.',
        topicTag: 'Chemiosmosis',
      },
    ],
    clozeItems: [
      {
        id: 'cz-bio-1',
        before: 'During chemiosmosis, protons flow down their electrochemical gradient through ',
        answer: 'ATP synthase',
        after: ' to phosphorylate ADP into ATP.',
        choices: ['ATP synthase', 'DNA helicase', 'RNA polymerase', 'Phosphofructokinase'],
        hint: 'The molecular turbine embedded in the inner membrane.',
      },
      {
        id: 'cz-bio-2',
        before: 'On the lagging strand of DNA replication, short discontinuous segments called ',
        answer: 'Okazaki fragments',
        after: ' are later joined together by DNA ligase.',
        choices: ['Okazaki fragments', 'TATA boxes', 'Intron loops', 'Cristae folds'],
        hint: 'Named after the Japanese molecular biologists who discovered them.',
      },
      {
        id: 'cz-bio-3',
        before: 'In eukaryotes, noncoding ',
        answer: 'introns',
        after: ' are removed from pre-mRNA by the spliceosome while coding exons are joined.',
        choices: ['introns', 'anticodons', 'codons', 'ribosomes'],
        hint: 'Intervening sequences excised before translation.',
      },
      {
        id: 'cz-bio-4',
        before: 'When oxygen is scarce, muscle cells rely on fermentation primarily to regenerate ',
        answer: 'NAD+',
        after: ' so glycolysis can continue generating ATP.',
        choices: ['NAD+', 'FADH2', 'Acetyl-CoA', 'O2'],
        hint: 'Oxidized electron carrier needed in step 6 of glycolysis.',
      },
    ],
    trueFalseItems: [
      {
        id: 'tf-bio-1',
        statement: 'Glycolysis requires molecular oxygen directly to break glucose into pyruvate.',
        isTrue: false,
        explanation: 'Glycolysis is strictly anaerobic and occurs in the cytosol whether oxygen is present or absent.',
      },
      {
        id: 'tf-bio-2',
        statement: 'Each newly replicated DNA double helix contains one original parental strand and one newly synthesized strand.',
        isTrue: true,
        explanation: 'This defines semiconservative replication, demonstrated classically by the Meselson-Stahl experiment.',
      },
      {
        id: 'tf-bio-3',
        statement: 'Introns are the expressed coding segments retained in mature eukaryotic mRNA.',
        isTrue: false,
        explanation: 'Exons are retained and expressed; introns are excised by the spliceosome.',
      },
      {
        id: 'tf-bio-4',
        statement: 'The citric acid cycle takes place inside the mitochondrial matrix in eukaryotes.',
        isTrue: true,
        explanation: 'Pyruvate is imported into the mitochondrial matrix, converted to acetyl-CoA, and oxidized through the Krebs cycle.',
      },
      {
        id: 'tf-bio-5',
        statement: 'DNA ligase is responsible for unwinding the hydrogen bonds between base pairs at the replication fork.',
        isTrue: false,
        explanation: 'Helicase unwinds the double helix; DNA ligase seals breaks in the sugar-phosphate backbone.',
      },
      {
        id: 'tf-bio-6',
        statement: 'ATP acts as an allosteric inhibitor of phosphofructokinase when cellular energy is plentiful.',
        isTrue: true,
        explanation: 'High ATP slows glycolysis through negative feedback inhibition on PFK.',
      },
    ],
    memoryPairs: [
      { id: 'mem-1', term: 'Helicase', clue: 'Unzips the DNA double helix' },
      { id: 'mem-2', term: 'ATP Synthase', clue: 'Proton-driven molecular turbine' },
      { id: 'mem-3', term: 'Spliceosome', clue: 'Removes introns from pre-mRNA' },
      { id: 'mem-4', term: 'Glycolysis', clue: 'Cytosolic split of glucose' },
      { id: 'mem-5', term: 'DNA Ligase', clue: 'Seals Okazaki backbone nicks' },
      { id: 'mem-6', term: 'Cristae', clue: 'Inner mitochondrial membrane folds' },
    ],
  },
  {
    id: 'deck_macro_econ_sample',
    title: 'Monetary Policy & Macroeconomic Cycles',
    subject: 'Economics',
    createdAt: '2026-12-04T15:30:00.000Z',
    estimatedMinutes: 14,
    providerUsed: 'Curated Sample Deck',
    sources: [
      {
        id: 'src_econ_pptx',
        name: 'Macro_Lecture_06.pptx',
        kind: 'pptx',
        sizeBytes: 2104300,
        detail: '19 slides',
      },
    ],
    sourceTextSnippet:
      'Central banks steer inflation and employment through open market operations, the policy interest rate, and reserve requirements. The Phillips Curve illustrates short-run trade-offs between inflation and unemployment. Fiscal multipliers amplify changes in autonomous government spending depending on the marginal propensity to consume (MPC).',
    executiveSummary:
      'An analytical overview of how central banks and treasuries stabilize aggregate demand, manage inflation expectations, and counter recessionary or overheating output gaps.',
    keyTakeaways: [
      'Open market purchases inject bank reserves and lower short-term interest rates to stimulate investment.',
      'The spending multiplier equals 1 / (1 - MPC), growing larger when households spend a higher share of additional income.',
      'Long-run aggregate supply (LRAS) is vertical at potential output, meaning purely monetary expansion eventually raises prices rather than real GDP.',
    ],
    studyGuide: [
      {
        id: 'sec-ec-1',
        title: 'Central Bank Monetary Instruments',
        tag: 'Monetary Policy',
        summary:
          'Central banks adjust short-term nominal interest rates and liquidity using open market operations, standing lending facilities, and interest on reserve balances.',
        bullets: [
          'Buying government bonds expands reserves and eases financial conditions.',
          'Raising the policy rate cools excess aggregate demand and anchors inflation expectations.',
        ],
        keyTerms: [
          { term: 'Open Market Operations', definition: 'Central bank purchases or sales of government securities to adjust system liquidity.' },
          { term: 'Real Interest Rate', definition: 'Nominal interest rate minus expected inflation (Fisher equation).' },
        ],
      },
      {
        id: 'sec-ec-2',
        title: 'Fiscal Multipliers & Aggregate Demand',
        tag: 'Fiscal Policy',
        summary:
          'Changes in government spending or taxes ripple through household consumption, governed by the marginal propensity to consume (MPC).',
        bullets: [
          'Spending multiplier = 1 / (1 - MPC); tax multiplier = -MPC / (1 - MPC).',
          'Crowding out occurs when deficit-financed borrowing pushes up interest rates and dampens private investment.',
        ],
        keyTerms: [
          { term: 'Crowding Out', definition: 'Reduction in private investment caused by higher interest rates from expansionary fiscal deficits.' },
        ],
      },
    ],
    mcqs: [
      {
        id: 'q-ec-1',
        question: 'If the marginal propensity to consume (MPC) is 0.75, what is the simple autonomous spending multiplier?',
        options: ['1.33', '3.0', '4.0', '7.5'],
        correctIndex: 2,
        explanation:
          'The spending multiplier is 1 / (1 - MPC). Substituting MPC = 0.75 yields 1 / 0.25 = 4.0.',
        topicTag: 'Fiscal Multipliers & Aggregate Demand',
        difficulty: 'Core',
      },
      {
        id: 'q-ec-2',
        question: 'Which central bank action is most consistent with contractionary monetary policy aimed at curbing inflation?',
        options: [
          'Purchasing Treasury bonds on the open market',
          'Selling government securities to drain bank reserves and raise short-term rates',
          'Cutting the interest rate paid on bank reserves to zero',
          'Increasing government infrastructure transfers',
        ],
        correctIndex: 1,
        explanation:
          'Selling government securities removes reserves from the banking system, pushing short-term interest rates upward and slowing aggregate demand.',
        topicTag: 'Central Bank Monetary Instruments',
        difficulty: 'Applied',
      },
    ],
    lineMatchRounds: [
      {
        id: 'match-ec-1',
        title: 'Round 1 — Macro Policy Core',
        subtitle: 'Pair each macroeconomic concept with its concise definition.',
        pairs: [
          { id: 'me-1', term: 'Fisher Equation', definition: 'Relates nominal rate, real interest rate, and expected inflation.' },
          { id: 'me-2', term: 'Crowding Out', definition: 'Deficit borrowing lifts interest rates and trims private investment.' },
          { id: 'me-3', term: 'LRAS Curve', definition: 'Vertical potential output line independent of the price level.' },
          { id: 'me-4', term: 'MPC', definition: 'Fraction of each extra dollar of disposable income that is spent.' },
        ],
      },
    ],
    flashcards: [
      {
        id: 'fc-ec-1',
        front: 'Simple Spending Multiplier formula',
        back: 'k = 1 / (1 - MPC)',
        hint: 'Inverse of the marginal propensity to save.',
        topicTag: 'Fiscal Policy',
      },
      {
        id: 'fc-ec-2',
        front: 'Fisher Equation (approximate form)',
        back: 'Real Interest Rate ≈ Nominal Interest Rate − Expected Inflation',
        hint: 'Links nominal borrowing costs to purchasing power.',
        topicTag: 'Monetary Policy',
      },
    ],
    clozeItems: [
      {
        id: 'cz-ec-1',
        before: 'When an economy operates at full employment, the long-run aggregate supply curve is ',
        answer: 'vertical',
        after: ' at potential real GDP.',
        choices: ['vertical', 'horizontal', 'downward-sloping', 'inverted'],
        hint: 'Output depends on technology and labor, not price level.',
      },
    ],
    trueFalseItems: [
      {
        id: 'tf-ec-1',
        statement: 'Open market purchases of government bonds decrease reserves in the commercial banking system.',
        isTrue: false,
        explanation: 'Purchasing bonds credits commercial bank reserve accounts, increasing liquidity.',
      },
      {
        id: 'tf-ec-2',
        statement: 'A higher marginal propensity to consume produces a larger fiscal spending multiplier.',
        isTrue: true,
        explanation: 'Because 1 / (1 - MPC) rises as MPC approaches 1, each round of re-spending is larger.',
      },
    ],
    memoryPairs: [
      { id: 'mem-ec-1', term: 'MPC', clue: 'Share of extra income spent' },
      { id: 'mem-ec-2', term: 'LRAS', clue: 'Vertical potential output line' },
      { id: 'mem-ec-3', term: 'OMO Purchase', clue: 'Injects reserves, lowers rates' },
      { id: 'mem-ec-4', term: 'Crowding Out', clue: 'Deficits dampen private investment' },
    ],
  },
];
