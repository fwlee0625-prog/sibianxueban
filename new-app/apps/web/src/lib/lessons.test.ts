import { describe, expect, it } from "vitest";
import { lessons } from "./lessons";

describe("fixed five-lesson curriculum",()=>{
  it("keeps the approved five lesson order",()=>{
    expect(lessons.map(lesson=>lesson.title)).toEqual([
      "信息检索的模型","搜索引擎与在线数据库","信息检索的方法","利用检索素材制作海报","单元综合实践",
    ]);
  });
  it("requires two distinct poster concepts",()=>{
    const poster=lessons.find(lesson=>lesson.id===4)!;
    expect(poster.fields.map(field=>field.key)).toContain("ideaOne");
    expect(poster.fields.map(field=>field.key)).toContain("ideaTwo");
  });
});
