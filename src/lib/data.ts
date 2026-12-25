import pathwaysJson from "../../data/pathways.json";
import scholarshipsJson from "../../data/scholarships.json";
import type { PathwayRecord, ScholarshipRecord } from "./types";

export const pathways = pathwaysJson as PathwayRecord[];
export const scholarships = scholarshipsJson as ScholarshipRecord[];
