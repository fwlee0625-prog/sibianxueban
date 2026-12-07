import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lessons } from "../../lib/lessons";
import { StudentHome } from "./StudentHome";

describe("StudentHome", () => {
  it("shows each lesson's thinking dimension beside its lesson number", () => {
    const markup = renderToStaticMarkup(
      <StudentHome
        studentCode="TEST"
        submittedCount={0}
        nextLesson={lessons[0]}
        openLesson={() => {}}
        studentRecords={[]}
        importFile={() => {}}
      />,
    );

    const dimensions = Array.from(
      markup.matchAll(/<span>第 (\d) 课<\/span><span class="student-lesson-dimension">([^<]+)<\/span>/g),
      ([, number, dimension]) => [number, dimension],
    );
    expect(dimensions).toEqual([
      ["1", "问题解决"],
      ["2", "决策"],
      ["3", "问题解决 · 决策"],
      ["4", "批判性思维 · 创造性思维"],
    ]);
  });
});
