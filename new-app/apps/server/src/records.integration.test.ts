import { beforeEach, describe, expect, it, vi } from "vitest";

const testDbState=vi.hoisted(()=>({db:null as unknown}));

vi.mock("./database/client.js",async()=>{
  const {default:Database}=await import("better-sqlite3");
  const {schemaSql}=await import("./database/schema.js");
  const db=new Database(":memory:");
  db.exec(schemaSql);
  testDbState.db=db;
  return {db};
});

process.env.NODE_ENV="test";
process.env.SESSION_SECRET="sibian-test-session-secret-at-least-32-characters";

const records=await import("./records.js");
const teacherRecords=await import("./services/teacher-record-service.js");
const recoveryService=await import("./services/learner-recovery-service.js");
const taskImportService=await import("./services/task-import-service.js");
const database=testDbState.db as {exec:(sql:string)=>void;prepare:(sql:string)=>{get:(...values:unknown[])=>unknown;run:(...values:unknown[])=>unknown}};

beforeEach(()=>{
  database.exec("DELETE FROM learning_records; DELETE FROM learner_bindings; DELETE FROM recovery_codes; DELETE FROM chat_usage;");
});

function expectError(action:()=>unknown,code:string){
  try{action();}catch(error){
    expect(error).toMatchObject({code});
    return;
  }
  throw new Error(`Expected AppError ${code}`);
}

describe("learning record service integration",()=>{
  it("enforces independent initial answer and required fields before submission",()=>{
    const owner="visitor:student-one",studentCode="S2026_01";
    const record=records.createLearningRecord(owner,studentCode,1);
    expectError(()=>records.submitLearningRecord(owner,record.id,studentCode),"INITIAL_REQUIRED");

    records.saveInitialAttempt(owner,record.id,studentCode,"我想了解网络信息如何检索","answer");
    expectError(()=>records.submitLearningRecord(owner,record.id,studentCode),"REQUIRED_FIELD_MISSING");

    records.saveDraft(owner,record.id,studentCode,{
      initial:"我需要查找校园科普信息",
      revised:"明确对象为七年级学生，主题为网络信息检索",
      reason:"我把宽泛主题拆成对象、主题和用途",
      reflection:"先确定需求可以减少无关结果",
    });
    const submitted=records.submitLearningRecord(owner,record.id,studentCode);
    expect(submitted.status).toBe("submitted");
    expect(submitted.revisions.at(-1)?.reason).toBe("submitted");
  });


  it("allows migrated learners to continue with an existing legacy identifier only",()=>{
    const owner="visitor:legacy-code",legacyCode="old_student";
    expectError(()=>records.createLearningRecord(owner,legacyCode,1),"INVALID_STUDENT_CODE");
    const seed=records.createLearningRecord(owner,"S2026_08",1);
    const row=database.prepare("SELECT payload_json FROM learning_records WHERE id=?").get(seed.id) as {payload_json:string};
    const payload=JSON.parse(row.payload_json) as {studentCode:string};
    payload.studentCode=legacyCode;
    database.prepare("UPDATE learning_records SET student_code=?,payload_json=? WHERE id=?").run(legacyCode,JSON.stringify(payload),seed.id);
    const continued=records.createLearningRecord(owner,legacyCode,2);
    expect(continued.studentCode).toBe(legacyCode);
    expect(continued.lessonId).toBe(2);
  });

  it("prevents one visitor session from reading another visitor's records",()=>{
    const record=records.createLearningRecord("visitor:owner-a","S2026_02",1);
    expectError(()=>records.getRecordForStudent("visitor:owner-b","S2026_02",record.id),"RECORD_NOT_FOUND");
    expect(records.listAccessibleRecords("visitor:owner-b","S2026_02").records).toHaveLength(0);
  });

  it("redeems a recovery code once and binds the new session to the original learner",()=>{
    const owner="visitor:old-device",studentCode="S2026_03";
    const record=records.createLearningRecord(owner,studentCode,1);
    const recovery=recoveryService.createRecoveryCode(record.learnerId,studentCode);
    const restored=recoveryService.redeemRecoveryCode("visitor:new-device",recovery.code);
    expect(restored.studentCode).toBe(studentCode);
    expect(restored.learnerId).toBe(record.learnerId);
    expect(records.getRecordForStudent("visitor:new-device",studentCode,record.id).id).toBe(record.id);
    expectError(()=>recoveryService.redeemRecoveryCode("visitor:third-device",recovery.code),"RECOVERY_CODE_EXPIRED");
  });

  it("stores confirmed previous-lesson context as a snapshot",()=>{
    const owner="visitor:context-test",studentCode="S2026_04";
    const previous=records.createLearningRecord(owner,studentCode,1);
    records.saveDraft(owner,previous.id,studentCode,{
      initial:"先明确检索目标",
      revised:"围绕七年级学生查找校园科普内容",
      reason:"限定了主题和读者",
      reflection:"需求越清晰越容易选择工具",
    });
    const current=records.createLearningRecord(owner,studentCode,2);
    const confirmed=records.confirmContext(owner,current.id,studentCode,[previous.id]);
    expect(confirmed.context).toHaveLength(1);
    expect(confirmed.context[0]?.recordId).toBe(previous.id);
    expect(confirmed.context[0]?.summary).toContain("围绕七年级学生");
    expect(confirmed.context[0]?.sourceUpdatedAt).toBe(previous.updatedAt);
  });

  it("returns teacher list summaries without requiring full history in the response",()=>{
    const owner="visitor:teacher-summary",studentCode="S2026_05";
    const record=records.createLearningRecord(owner,studentCode,1);
    records.saveInitialAttempt(owner,record.id,studentCode,"我想了解如何核查网络信息","answer");
    records.saveDraft(owner,record.id,studentCode,{initial:"检索需求",revised:"核查信息来源",reason:"比较来源可靠性",reflection:"记录检索依据"});
    const page=teacherRecords.listTeacherRecordSummaries({page:1,limit:20});
    expect(page.total).toBe(1);
    expect(page.records[0]).toMatchObject({id:record.id,studentCode,messageCount:0,revisionCount:1,eventCount:1});
    expect(page.records[0]?.initialAttempt?.text).toBe("我想了解如何核查网络信息");
  });


  it("imports task copies without carrying over proof or process state and skips exact duplicates",()=>{
    const owner="visitor:import-test",studentCode="S2026_07";
    const source={
      id:'source-"%_identity',lessonId:1,
      fields:{initial:"先明确检索目标",revised:"围绕校园科普主题检索",reason:"主题更明确",reflection:"比较来源可靠性"},
      initialAttempt:{text:"旧设备上的初答"},
      messages:[{id:"old-ai-message",role:"assistant",content:"旧设备上的提示",time:"2026-12-04T00:00:00.000Z"}],
      events:[{id:"old-event",type:"submitted",time:"2026-12-04T00:00:00.000Z"}],
      revisions:[{id:"old-revision",time:"2026-12-04T00:00:00.000Z"}],
      context:[{recordId:"old-context",lessonId:1,summary:"旧前课成果"}],
    };
    expect(taskImportService.importTaskCopies(owner,studentCode,[source])).toEqual({imported:1,skipped:0});
    const imported=records.listAccessibleRecords(owner,studentCode).records[0];
    expect(imported?.status).toBe("draft");
    expect(imported?.initialAttempt).toBeUndefined();
    expect(imported?.messages[0]?.source).toBe("imported");
    expect(imported?.events).toEqual([]);
    expect(imported?.revisions).toEqual([]);
    expect(imported?.context).toEqual([]);
    expect(taskImportService.importTaskCopies(owner,studentCode,[source])).toEqual({imported:0,skipped:1});
    expect(records.listAccessibleRecords(owner,studentCode).records).toHaveLength(1);
  });

  it("requires two genuinely different poster concepts",()=>{
    const owner="visitor:poster-test",studentCode="S2026_06";
    const record=records.createLearningRecord(owner,studentCode,4);
    records.saveInitialAttempt(owner,record.id,studentCode,"我想制作一张帮助同学核查网络信息的海报","answer");
    const sameIdea={initial:"我会核查信息来源",revised:"结论需要有可靠来源",ideaOne:"用步骤图说明核查来源",ideaTwo:"用步骤图说明核查来源",reason:"步骤图更清楚",reflection:"证据需要核查"};
    records.saveDraft(owner,record.id,studentCode,sameIdea);
    expectError(()=>records.submitLearningRecord(owner,record.id,studentCode),"POSTER_IDEAS_NOT_DISTINCT");
    const submitted=records.saveDraft(owner,record.id,studentCode,{ideaTwo:"用真假案例对照说明核查方法"});
    expect(records.submitLearningRecord(owner,record.id,studentCode).status).toBe("submitted");
    expect(submitted.fields.ideaTwo??"").toContain("真假案例");
  });
});
