import { afterEach, describe, expect, it, vi } from "vitest";

const mockEnv=vi.hoisted(()=>({DEEPSEEK_MODEL:"deepseek-chat"}));
const getDeepSeekApiKey = vi.hoisted(() => vi.fn<() => string | undefined>().mockReturnValue("test-deepseek-key"));
vi.mock("../config/env.js",()=>({env:mockEnv}));
vi.mock("../services/deepseek-settings-service.js", () => ({ getDeepSeekApiKey }));

import { completeDeepSeekChat } from "./deepseek-client.js";

afterEach(()=>{
  vi.unstubAllGlobals();
  getDeepSeekApiKey.mockReset().mockReturnValue("test-deepseek-key");
});

describe("DeepSeek integration",()=>{
  it("sends server-side credentials and returns normalized assistant content",async()=>{
    const fetchMock=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices:[{message:{content:"  先核查信息来源，再比较证据。  "}}],
    }),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);

    const result=await completeDeepSeekChat([{role:"system",content:"教学规则"},{role:"user",content:"我该怎么开始？"}]);
    expect(result).toEqual({content:"先核查信息来源，再比较证据。",model:"deepseek-chat"});
    expect(fetchMock).toHaveBeenCalledWith("https://api.deepseek.com/chat/completions",expect.objectContaining({
      method:"POST",
      headers:expect.objectContaining({Authorization:"Bearer test-deepseek-key"}),
    }));
  });

  it("maps authentication failures without exposing upstream response bodies",async()=>{
    const fetchMock=vi.fn<typeof fetch>().mockResolvedValue(new Response("sensitive upstream detail",{status:401}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(completeDeepSeekChat([{role:"user",content:"hello"}])).rejects.toMatchObject({
      code:"API_KEY_INVALID",status:503,message:"API 认证未通过，请检查服务端密钥。",
    });
  });

  it("rejects empty or malformed assistant responses",async()=>{
    const fetchMock=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:"  "}}]}),{status:200}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(completeDeepSeekChat([{role:"user",content:"hello"}])).rejects.toMatchObject({
      code:"INVALID_UPSTREAM_RESPONSE",status:502,
    });
  });

  it("fails clearly when the server API key is absent",async()=>{
    getDeepSeekApiKey.mockReturnValue(undefined);
    const fetchMock=vi.fn<typeof fetch>();
    vi.stubGlobal("fetch",fetchMock);
    await expect(completeDeepSeekChat([{role:"user",content:"hello"}])).rejects.toMatchObject({
      code:"API_NOT_CONFIGURED",status:503,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
