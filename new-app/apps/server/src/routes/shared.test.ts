import { describe, expect, it } from "vitest";
import { csvCell } from "./routes/shared.js";

describe("CSV cell encoding",()=>{
  it("quotes separators and escapes embedded quotes",()=>{
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
  });
  it("neutralizes spreadsheet formula prefixes",()=>{
    expect(csvCell("=1+1")).toBe('"\'=1+1"');
    expect(csvCell("\t@SUM(A1:A2)")).toBe('"\'\t@SUM(A1:A2)"');
  });
  it("does not alter ordinary text or numeric values",()=>{
    expect(csvCell("校园科普")).toBe('"校园科普"');
    expect(csvCell(-3)).toBe('"-3"');
  });
});
