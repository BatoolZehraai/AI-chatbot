// === Configuration ===
const API_KEY = "AIzaSyD7xBgl_gXAwNxaWwl8-9oaRPktUEB6QAM"; // Replace with your Gemini API key
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

// === Select Elements ===
const suggestions = document.querySelectorAll(".suggestions-item");
const chatsContainer = document.querySelector(".chats-container");
const promptInput = document.querySelector(".prompt-input");
const sendBtn = document.querySelector("#send-prompt-btn");
const stopBtn = document.querySelector("#stop-response-btn");
const themeToggleBtn = document.querySelector("#theme-toggle-btn");
const deleteChatsBtn = document.querySelector("#delete-chats-btn");
const fileInput = document.querySelector("#file-input");
const fileWrapper = document.querySelector(".file-upload-wrapper");
const addFileBtn = document.querySelector("#add-file-btn");
const cancelFileBtn = document.querySelector("#cancel-file-btn");
const filePreview = document.querySelector(".file-preview");

let controller; // For stopping fetch request

// === Utility: Create Chat Message ===
function createMessage(text, type, file = null) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", type);
    if (file) msgDiv.classList.add("file-message"); // special style for file uploads

    const avatar = document.createElement("div");
    avatar.classList.add("avatar");
    avatar.textContent = type === "user-message" ? "🧑" : "🤖";

    const messageText = document.createElement("div");
    messageText.classList.add("message-text");
    messageText.textContent = text;
    
    if (type === "user-message") {
        // User: text first, avatar last → avatar on right
        msgDiv.appendChild(messageText);
        msgDiv.appendChild(avatar);
    } else {
        // Bot: avatar first, text after → avatar on left
        msgDiv.appendChild(avatar);
        msgDiv.appendChild(messageText);
    }

    if (file) {
        if (file.type.startsWith("image/")) {
            const img = document.createElement("img");
            img.src = URL.createObjectURL(file);
            img.classList.add("img-attachment");
            msgDiv.appendChild(img);
        } else {
            const fileBox = document.createElement("div");
            fileBox.classList.add("file-attachment");
            fileBox.innerHTML = `<span class="material-symbols-rounded">description</span> ${file.name}`;
            msgDiv.appendChild(fileBox);
        }
    }

    chatsContainer.appendChild(msgDiv);
    setTimeout(() => {
        chatsContainer.scrollTo({ 
            top: chatsContainer.scrollHeight, 
            behavior: "smooth" 
        });
    }, 100); // 0.1 second delay so DOM updates first
    
}

// === Utility: Loading Animation ===
function createLoadingMessage() {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", "bot-message", "loading");

    const avatar = document.createElement("div");
    avatar.classList.add("avatar");
    avatar.textContent = "🤖";

    const dots = document.createElement("div");
    dots.classList.add("message-text");
    dots.textContent = "Typing...";

    msgDiv.appendChild(avatar);
    msgDiv.appendChild(dots);

    chatsContainer.appendChild(msgDiv);
    chatsContainer.scrollTop = chatsContainer.scrollHeight;

    return msgDiv;
}

// === Send Message ===
async function sendMessage(message, file = null) {
    if (!message.trim() && !file) return;

    document.body.classList.add("chats-active");

    createMessage(message, "user-message", file);

    promptInput.value = "";
    fileInput.value = "";
    fileWrapper.classList.remove("active", "img-attached", "file-attached");

    const loadingMsg = createLoadingMessage();
    document.body.classList.add("bot-responding");
    stopBtn.style.display = "block";

    try {
        controller = new AbortController();

        let parts = [];
        if (message.trim()) parts.push({ text: message });

        if (file && file.type.startsWith("image/")) {
            const base64Image = await toBase64(file);
            parts.push({
                inline_data: {
                    mime_type: file.type,
                    data: base64Image
                }
            });
        }

        const payload = { contents: [{ parts }] };

        const res = await fetch(API_URL, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);
        const data = await res.json();

        loadingMsg.remove();
        document.body.classList.remove("bot-responding");
        stopBtn.style.display = "none";

        // const botReply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I didn't understand.";
        // createMessage(botReply, "bot-message");
        // Extract and clean bot response text (removes **bold** asterisks)
        const botReply = data.candidates[0].content.parts[0].text
            .replace(/\*\*(.*?)\*\*/g, "$1")
            .replace(/^\s*\*\s*/gm, "• ") 
            .replace(/#/g, "")    // Replace single asterisks with bullet points with space
            .trim();

        createMessage(botReply, "bot-message");

    } catch (err) {
        loadingMsg.remove();
        document.body.classList.remove("bot-responding");
        stopBtn.style.display = "none";
        createMessage("⚠️ Request stopped or failed.", "bot-message");
    }
}
function toBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
    });
}

// === Event Listeners ===
sendBtn.addEventListener("click", (e) => {
    e.preventDefault();
    sendMessage(promptInput.value, fileInput.files[0] || null);
});

suggestions.forEach(item => {
    item.addEventListener("click", () => {
        sendMessage(item.querySelector(".text").textContent);
    });
});

addFileBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        fileWrapper.classList.add("active");
        if (file.type.startsWith("image/")) {
            fileWrapper.classList.add("img-attached");
            filePreview.src = URL.createObjectURL(file);
        } else {
            fileWrapper.classList.add("file-attached");
        }
    }
});

cancelFileBtn.addEventListener("click", () => {
    fileInput.value = "";
    fileWrapper.classList.remove("active", "img-attached", "file-attached");
});

themeToggleBtn.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");
});

deleteChatsBtn.addEventListener("click", () => {
    chatsContainer.innerHTML = "";
    document.body.classList.remove("chats-active");
});

stopBtn.addEventListener("click", () => {
    if (controller) controller.abort();
});

// === Enter Key Send ===
promptInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage(promptInput.value, fileInput.files[0] || null);
    }
});
