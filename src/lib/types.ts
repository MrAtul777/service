export type PropertyDTO = { id: string; name: string; city: string | null };

export type TaskDTO = {
  id: string;
  title: string;
  category: string;
  dueDate: string | null;
  status: "PENDING" | "DONE";
  propertyId: string | null;
  propertyName: string | null;
  staffName: string | null;
};

export type StaffDTO = {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  offDay: string | null;
  salaryNote: string | null;
  accessToken: string;
  isActive: boolean;
  propertyId: string | null;
  propertyName: string | null;
};

export type AssetDTO = {
  id: string;
  name: string;
  vendorName: string | null;
  vendorPhone: string | null;
  nextServiceDate: string | null;
  propertyId: string | null;
  propertyName: string | null;
};

export type PersonDTO = {
  id: string;
  name: string;
  relation: string | null;
  eventType: string;
  eventDate: string | null;
  /** days until the next occurrence of the month/day; null if no date */
  daysUntil: number | null;
  allergies: string | null;
  giftingPreferences: string | null;
};

export type DashboardData = {
  householdId: string;
  householdName: string;
  properties: PropertyDTO[];
  tasks: TaskDTO[];
  staff: StaffDTO[];
  assets: AssetDTO[];
  people: PersonDTO[];
};
