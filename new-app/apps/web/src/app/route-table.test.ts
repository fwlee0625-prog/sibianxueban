import { describe, expect, it } from "vitest";
import { routeTable } from "./route-table";

const root = routeTable[2];
const children = root?.children ?? [];
const teacher = children.find(child => child.path === "teacher");
const teacherChildren = teacher?.children ?? [];

describe("browser route table", () => {
  it("exposes the login page outside the guarded shell", () => {
    expect(routeTable[0]?.path).toBe("/login");
  });

  it("exposes the student register page outside the guarded shell", () => {
    expect(routeTable[1]?.path).toBe("/register");
  });

  it("keeps the student home as the index route", () => {
    expect(root?.path).toBe("/");
    expect(children.some(child => child.index === true)).toBe(true);
  });

  it("exposes the lesson workspace by lesson id", () => {
    expect(children.some(child => child.path === "lesson/:lessonId")).toBe(true);
  });

  it("exposes the teacher workspace as a layout route with modules", () => {
    expect(teacher).toBeDefined();
    expect(teacherChildren.some(child => child.index === true)).toBe(true);
    expect(teacherChildren.some(child => child.path === "accounts")).toBe(true);
    expect(teacherChildren.some(child => child.path === "records")).toBe(true);
    expect(teacherChildren.some(child => child.path === "settings")).toBe(true);
  });

  it("exposes a shareable record detail inside the teacher workspace", () => {
    expect(teacherChildren.some(child => child.path === "records/:recordId")).toBe(true);
  });

  it("falls back to a not found page for unknown paths", () => {
    expect(children.some(child => child.path === "*")).toBe(true);
  });
});
