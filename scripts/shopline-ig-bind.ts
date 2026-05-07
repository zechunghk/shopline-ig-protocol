import { chromium, Browser, Page, BrowserContext } from "playwright";
import * as fs from "fs";
import * as path from "path";

interface Customer {
  name: string;
  igUsername?: string;
  shoplineAdded: boolean;
  notes?: string;
  error?: string;
}

interface Config {
  messageCenterUrl: string;
  instagramUrl: string;
  shoplineUsersUrl: string;
  credentials: {
    email: string;
    password: string;
  };
  logFilePath: string;
}

const CONFIG: Config = {
  messageCenterUrl:
    "https://message-center.shoplineapp.com/admin/66082777f1ddb40065510e0d/instant?locale=zh-hant&platform_channel_id=425467131333024",
  instagramUrl: "https://www.instagram.com/direct/inbox/",
  shoplineUsersUrl: "https://admin.shoplineapp.com/admin/icrystalhk/users?page=1",
  credentials: {
    email: process.env.SHOPLINE_EMAIL || "ccyee2@gmail.com",
    password: process.env.SHOPLINE_PASSWORD || "sansut-pezTeg-9tacno",
  },
  logFilePath: path.join(__dirname, "..", "protocols", "shopline-ig-added.md"),
};

async function delay(seconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}

async function readLogFile(): Promise<string[]> {
  if (!fs.existsSync(CONFIG.logFilePath)) {
    return [];
  }
  const content = fs.readFileSync(CONFIG.logFilePath, "utf-8");
  const lines = content.split("\n");
  return lines.filter((line) => line.includes("|")).map((line) => {
    const parts = line.split("|").filter((p) => p.trim());
    return parts[1]?.trim() || "";
  });
}

async function appendToLog(customer: Customer): Promise<void> {
  const date = new Date().toISOString().split("T")[0];
  const ig = customer.igUsername || "❌ Not found";
  const status = customer.shoplineAdded ? "✅" : "⏳";
  const line = `| ${customer.name} | ${ig} | ${customer.notes || ""} | ${date} | ${status}\n`;

  if (!fs.existsSync(CONFIG.logFilePath)) {
    const header = "| 顧客名 | IG Username | 備註 | 日期 | 狀態 |\n|--------|-------------|------|------|------|\n";
    fs.writeFileSync(CONFIG.logFilePath, header);
  }
  fs.appendFileSync(CONFIG.logFilePath, line);
}

async function loginToShopline(page: Page): Promise<boolean> {
  console.log("🔄 登入 SHOPLINE...");
  try {
    await page.goto(CONFIG.messageCenterUrl, { waitUntil: "networkidle" });
    await delay(3);

    const emailInput = await page.$('input[type="email"], input[name="email"]');
    if (emailInput) {
      await emailInput.fill(CONFIG.credentials.email);
      await delay(1);
      const passwordInput = await page.$('input[type="password"]');
      if (passwordInput) {
        await passwordInput.fill(CONFIG.credentials.password);
        await delay(1);
        await page.click('button[type="submit"], button:has-text("登入")');
      }
    }

    console.log("✅ SHOPLINE 登入完成");
    return true;
  } catch (error) {
    console.error("❌ SHOPLINE 登入失敗:", error);
    return false;
  }
}

async function getCustomersFromMessageCenter(page: Page): Promise<string[]> {
  console.log("🔄 從 Message Center 搵顧客...");
  const customers: string[] = [];

  try {
    await page.goto(CONFIG.messageCenterUrl, { waitUntil: "networkidle" });
    await delay(3);

    const chatItems = await page.$$(".chat-item, [data-testid='chat-item'], li");
    for (const item of chatItems.slice(0, 10)) {
      const text = await item.textContent();
      if (text && text.trim() && !text.includes("系統") && !text.includes("通知")) {
        const name = text.split("\n")[0].trim();
        if (name && name.length > 1 && name.length < 50) {
          customers.push(name);
        }
      }
    }

    console.log(`✅ 找到 ${customers.length} 個顧客`);
  } catch (error) {
    console.error("❌ 獲取顧客失敗:", error);
  }

  return customers;
}

async function searchInstagram(page: Page, customerName: string): Promise<string | undefined> {
  console.log(`🔄 在 Instagram 搜尋: ${customerName}...`);

  try {
    await page.goto(CONFIG.instagramUrl, { waitUntil: "networkidle" });
    await delay(3);

    const searchBox = await page.$('input[placeholder*="搜尋"], input[placeholder*="Search"]');
    if (searchBox) {
      await searchBox.fill(customerName);
      await delay(2);
      await page.keyboard.press("Enter");
      await delay(2);

      const firstResult = await page.$("a[href*='/']:not([href='/'])");
      if (firstResult) {
        const href = await firstResult.getAttribute("href");
        if (href && href.includes("/")) {
          const username = href.split("/").filter(Boolean).pop();
          if (username && username !== "direct" && username !== "explore") {
            console.log(`✅ 找到 IG username: @${username}`);
            return username;
          }
        }
      }
    }
  } catch (error) {
    console.error(`❌ Instagram 搜尋失敗:`, error);
  }

  return undefined;
}

async function addIgToShoplineNotes(page: Page, customerName: string, igUsername: string): Promise<boolean> {
  console.log(`🔄 在 SHOPLINE 加 IG username 到顧客備註...`);

  try {
    await page.goto(CONFIG.shoplineUsersUrl, { waitUntil: "networkidle" });
    await delay(3);

    const searchBox = await page.$('input[placeholder*="搜尋"], input[type="search"]');
    if (searchBox) {
      await searchBox.fill(customerName);
      await delay(2);
      await page.keyboard.press("Enter");
      await delay(2);

      const customerRow = await page.$("tr:has-text('查閱'), a:has-text('查閱')");
      if (customerRow) {
        await customerRow.click();
        await delay(2);

        const notesInput = await page.$('textarea[name*="notes"], textarea[name*="remark"], input[name*="notes"]');
        if (notesInput) {
          const existingNotes = await notesInput.inputValue();
          const newNote = existingNotes
            ? `${existingNotes}\nIG: @${igUsername}`
            : `IG: @${igUsername}`;
          await notesInput.fill(newNote);

          const saveBtn = await page.$('button:has-text("儲存"), button:has-text("Save")');
          if (saveBtn) {
            await saveBtn.click();
            await delay(1);
            console.log(`✅ 已更新備註: IG: @${igUsername}`);
            return true;
          }
        }
      }
    }
  } catch (error) {
    console.error(`❌ SHOPLINE 更新失敗:`, error);
  }

  return false;
}

async function runAutomation(): Promise<void> {
  console.log("=== SHOPLINE IG Binding Automation 開始 ===\n");

  const browser: Browser = await chromium.launch({ headless: false });
  const context: BrowserContext = await browser.newContext();
  const page: Page = await context.newPage();

  let successCount = 0;
  let failCount = 0;

  try {
    const loggedIn = await loginToShopline(page);
    if (!loggedIn) {
      console.log("⚠️ 無法登入 SHOPLINE，跳過automation");
      return;
    }

    const existingCustomers = await readLogFile();
    const customers = await getCustomersFromMessageCenter(page);

    console.log(`\n📋 任務清單: ${customers.length} 個顧客`);

    for (const customerName of customers) {
      if (existingCustomers.includes(customerName)) {
        console.log(`⏭️ 已處理過: ${customerName}，跳過`);
        continue;
      }

      console.log(`\n📌 處理顧客: ${customerName}`);

      const customer: Customer = {
        name: customerName,
        shoplineAdded: false,
      };

      const igUsername = await searchInstagram(page, customerName);

      if (igUsername) {
        customer.igUsername = igUsername;
        const added = await addIgToShoplineNotes(page, customerName, igUsername);
        customer.shoplineAdded = added;

        if (added) {
          successCount++;
        } else {
          failCount++;
        }
      } else {
        customer.notes = "❌ 找不到 IG username";
        failCount++;
      }

      await appendToLog(customer);
    }

    console.log("\n=== 完成 ===");
    console.log(`✅ 成功: ${successCount}`);
    console.log(`❌ 失敗: ${failCount}`);
    console.log(`📄 記錄已更新: ${CONFIG.logFilePath}`);
  } catch (error) {
    console.error("❌ Automation 錯誤:", error);
  } finally {
    await browser.close();
    console.log("\n🖥️ 瀏覽器已關閉。按 Enter 退出...");
    await delay(30);
  }
}

runAutomation().catch(console.error);