import { z } from "zod";

const nullableStr = z.string().trim().min(1).nullish().transform((v) => v ?? null);

export const ExtractionSchema = z.object({
  properties: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        type: z.enum(["CITY_RESIDENCE", "FARMHOUSE", "APARTMENT", "OFFICE", "OTHER"]).catch("OTHER"),
        address: nullableStr,
        city: nullableStr,
      }),
    )
    .default([]),
  staff: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        role: z.enum(["DRIVER", "COOK", "CARETAKER", "HOUSEKEEPER", "GARDENER", "SECURITY", "OTHER"]).catch("OTHER"),
        phone: nullableStr,
        offDay: nullableStr,
        salaryNote: nullableStr,
        propertyName: nullableStr,
      }),
    )
    .default([]),
  assets: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        category: z.enum(["APPLIANCE", "PROPERTY_SYSTEM", "VEHICLE", "OTHER"]).catch("OTHER"),
        brand: nullableStr,
        vendorName: nullableStr,
        vendorPhone: nullableStr,
        nextServiceDate: nullableStr, // ISO yyyy-mm-dd
        propertyName: nullableStr,
        notes: nullableStr,
      }),
    )
    .default([]),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        category: z
          .enum(["HOUSEHOLD", "VEHICLE", "KITCHEN", "MAINTENANCE", "GARDEN", "SECURITY", "FAMILY", "GIFTING", "OTHER"])
          .catch("OTHER"),
        dueDate: nullableStr, // ISO yyyy-mm-dd
        recurrence: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]).catch("NONE"),
        staffName: nullableStr,
        propertyName: nullableStr,
        notes: nullableStr,
      }),
    )
    .default([]),
  contacts: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        relation: nullableStr,
        eventType: z.enum(["BIRTHDAY", "ANNIVERSARY", "OTHER"]).catch("OTHER"),
        eventDate: nullableStr, // ISO yyyy-mm-dd
        allergies: nullableStr,
        giftingPreferences: nullableStr,
        notes: nullableStr,
      }),
    )
    .default([]),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

export function parseDate(v: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
