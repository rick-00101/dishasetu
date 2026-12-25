import pathwaysJson from "../../data/pathways.json";
import scholarshipsJson from "../../data/scholarships.json";
import loansJson from "../../data/loans.json";
import type { LoanRecord, PathwayRecord, ScholarshipRecord } from "./types";

export const pathways = pathwaysJson as PathwayRecord[];
export const scholarships = scholarshipsJson as ScholarshipRecord[];
export const loans = loansJson as LoanRecord[];
