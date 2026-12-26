import { z } from "zod";
import { SKILLS } from "./types";

export const createRequestSchema = z.object({
    title: z
        .string({ required_error: "Title is required." })
        .trim()
        .min(3, "Title must be at least 3 characters.")
        .max(120, "Title must be at most 120 characters."),
    priority: z
        .number({
            required_error: "Priority is required.",
            invalid_type_error: "Priority must be 1, 2, or 3.",
        })
        .int("Priority must be a whole number.")
        .refine((val) => val === 1 || val === 2 || val === 3, {
            message: "Priority must be 1, 2, or 3.",
        }),
    skill: z.enum(SKILLS, {
        errorMap: () => ({
            message: "Skill must be one of: api, ui, data, security.",
        }),
    }),
    effortPoints: z
        .number({
            required_error: "Effort points are required.",
            invalid_type_error: "Effort points must be a number between 1 and 5.",
        })
        .int("Effort points must be a whole number.")
        .min(1, "Effort points must be between 1 and 5.")
        .max(5, "Effort points must be between 1 and 5."),
});

export type ValidatedCreateRequest = z.infer<typeof createRequestSchema>;

export function formatZodErrors(error: z.ZodError): Record<string, string> {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
        const field = issue.path[0] ? String(issue.path[0]) : "body";
        if (!fieldErrors[field]) {
            fieldErrors[field] = issue.message;
        }
    }
    return fieldErrors;
}