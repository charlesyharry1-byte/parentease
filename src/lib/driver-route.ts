import type { Student } from "@/lib/types";

export function studentsForDriverRoute(
  students: Student[],
  busRoute?: string | null,
): Student[] {
  const withBus = students.filter(
    (student) => student.uses_school_bus || Boolean(student.bus_route),
  );
  if (!busRoute) return withBus;
  const matched = withBus.filter(
    (student) => student.bus_route?.toLowerCase() === busRoute.toLowerCase(),
  );
  return matched.length ? matched : withBus;
}

export function driverRouteName(
  students: Student[],
  busRoute?: string | null,
): string {
  const routeStudents = studentsForDriverRoute(students, busRoute);
  if (
    busRoute &&
    routeStudents.some(
      (student) => student.bus_route?.toLowerCase() === busRoute.toLowerCase(),
    )
  ) {
    return busRoute;
  }
  return routeStudents[0]?.bus_route || busRoute || "Bus A";
}
