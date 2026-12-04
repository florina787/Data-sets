// Menopause research datasets: what they are, how they can be accessed, and what FEMORA may do with them.
import { VERIFIED_ON } from "./status";

export interface Dataset { id: string; name: string; what: string; access: string; restrictions: string[]; femoraUse: string; url: string; verified: string }

export const DATASETS: Dataset[] = [
  { id: "swan", name: "SWAN: Study of Women's Health Across the Nation", url: "https://www.swanstudy.org/swan-research/data-access/", verified: VERIFIED_ON,
    what: "A multi-site longitudinal study that began in 1994, with 3,302 participants followed over 17 visits.",
    access: "Public-use data through ICPSR (baseline to visit 10 per the SWAN page) and controlled access through the NIA Aging Research Biobank (screening to visit 17).",
    restrictions: ["The NIA Biobank route is controlled access: login, a request for materials and an agreement.", "The Biobank route carries specific restrictions, including no commercial use.", "Downloadable for research does not mean usable as LLM training data."],
    femoraUse: "Cite published SWAN findings as population context. Any analysis needs an approved, non-commercial research agreement first." },
  { id: "whi", name: "WHI: Women's Health Initiative", url: "https://biolincc.nhlbi.nih.gov/studies/whi_ctos/", verified: VERIFIED_ON,
    what: "Clinical trials (68,132 participants) and an observational study (93,676) of postmenopausal women.",
    access: "Through NHLBI BioLINCC: registered login and a data use agreement.",
    restrictions: ["BioLINCC lists \"Commercial Use Data Restrictions: Yes\"."],
    femoraUse: "Cite published WHI findings, especially on hormone therapy, from peer-reviewed papers. No commercial use of the data." },
  { id: "nhanes", name: "NHANES: National Health and Nutrition Examination Survey", url: "https://wwwn.cdc.gov/nchs/nhanes/", verified: VERIFIED_ON,
    what: "A continuous US national survey (cycles from 1999) with public and limited-access files.",
    access: "Public files can be downloaded under CDC's data user agreement; some files are limited access.",
    restrictions: ["Survey weights and design must be used for population estimates.", "No attempt to identify participants."],
    femoraUse: "Already used: FEMORA's menopause-age population model (4,640 women, NHANES 2013–2018; median 51), always shown as a population figure." },
  { id: "discoverwhr", name: "DiscoverWHR (NIH)", url: "https://discoverwhr.nih.gov/research/menopause/dsc/", verified: VERIFIED_ON,
    what: "An NIH catalogue that links menopause datasets in the NLM Dataset Catalog, such as SWAN and WHISH.",
    access: "A discovery tool. Each dataset keeps its own access rules.",
    restrictions: ["Check the licence of each linked dataset separately."],
    femoraUse: "Use it to find datasets; record each dataset's licence before any use." },
];

export const EVIDENCE_RULES = [
  "Published findings are cited as population context and never presented as an individual's diagnosis.",
  "A dataset is not used as an LLM training corpus just because researchers can download it.",
  "Commercial-use restrictions are honoured; restricted datasets stay out of the product.",
  "Every number Muse states must come from the reviewed library or her own records, never from a model's memory.",
];
