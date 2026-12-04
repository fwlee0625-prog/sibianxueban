const token = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
const headers = { "Content-Type": "application/json", "X-Sibian-Setup": token };
const message = document.getElementById("message"),
  button = document.getElementById("save");
fetch("/api/config", { headers })
  .then(async (r) => {
    const value = await r.json();
    if (!r.ok) throw Error(value.error);
    document.getElementById("model").value = value.model;
    document.querySelector(
      'input[name="mode"][value="' + value.mode + '"]',
    ).checked = true;
    if (value.hasKey) {
      document.getElementById("key").placeholder = "已配置密钥；留空保留原密钥";
      document.getElementById("keyHint").textContent =
        "填写新密钥可更换；留空保留已有密钥。";
    }
  })
  .catch((e) => {
    message.textContent = e.message;
    button.disabled = true;
  });
document.getElementById("settings").addEventListener("submit", async (e) => {
  e.preventDefault();
  button.disabled = true;
  message.textContent = "正在保存并启动，请稍候……";
  try {
    const response = await fetch("/api/config", {
      method: "POST",
      headers,
      body: JSON.stringify({
        apiKey: document.getElementById("key").value,
        model: document.getElementById("model").value,
        mode: document.querySelector('input[name="mode"]:checked').value,
      }),
    });
    const value = await response.json();
    if (!response.ok) throw Error(value.error);
    document.getElementById("key").value = "";
    document.getElementById("form").style.display = "none";
    document.getElementById("success").style.display = "block";
    document.getElementById("enter").href = value.url;
    const holder = document.getElementById("addresses");
    for (const [index, url] of value.urls.entries()) {
      const label = document.createElement("small");
      label.textContent =
        index === 0 ? "本机访问地址" : "同一网络的学生访问地址";
      holder.append(label);
      const link = document.createElement("a");
      link.className = "link";
      link.textContent = url;
      link.href = url;
      holder.append(link);
    }
  } catch (error) {
    message.textContent = error.message;
    button.disabled = false;
  }
});
