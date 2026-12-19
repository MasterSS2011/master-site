/**
 * MAIA CHAT WIDGET - v1.0
 * MAIA = Master Assistente de Inteligência Artificial
 * Assistente virtual Master Engenharia Aplicada
 *
 * Como usar: adicione no <body> das páginas:
 *   <script src="imagens/maia-chat.js" defer></script>
 *
 * Detecta idioma automaticamente pelo <html lang="...">
 * Para forçar: adicione data-lang="pt" ou data-lang="en" no <script>
 */

(function() {
  'use strict';

  // ============================================================
  // CONFIGURAÇÕES
  // ============================================================

  const WORKER_URL = 'https://maia-chat.mastercompany2011.workers.dev/chat';
  const WHATSAPP_URL = 'https://wa.me/5548998370848';
  const STORAGE_KEY = 'maia_chat_history_v1';

  // Detecta idioma
  const scriptTag = document.currentScript;
  const forcedLang = scriptTag ? scriptTag.getAttribute('data-lang') : null;
  const htmlLang = document.documentElement.lang || 'pt';
  const LANG = forcedLang || (htmlLang.startsWith('en') ? 'en' : 'pt');

  // Textos por idioma
  const TEXTS = {
    pt: {
      welcome: 'Oi! Sou a Maia, assistente da Master. Como posso te ajudar? 👋',
      placeholder: 'Digite sua pergunta...',
      sendHint: 'Enviar',
      closeHint: 'Fechar',
      openHint: 'Abrir chat',
      online: 'Online agora',
      title: 'Maia · Master',
      subtitle: 'Assistente virtual',
      footer: 'IA · Master Engenharia Aplicada · Conversas podem ser armazenadas para melhoria do atendimento',
      whatsappButton: '💬 Falar no WhatsApp',
      typing: 'Maia está digitando...',
      error: 'Erro de conexão. Tenta de novo ou fala no WhatsApp.',
    },
    en: {
      welcome: "Hi! I'm Maia, Master's assistant. How can I help you? 👋",
      placeholder: 'Type your question...',
      sendHint: 'Send',
      closeHint: 'Close',
      openHint: 'Open chat',
      online: 'Online now',
      title: 'Maia · Master',
      subtitle: 'Virtual assistant',
      footer: 'AI · Master Applied Engineering · Conversations may be stored to improve service',
      whatsappButton: '💬 Chat on WhatsApp',
      typing: 'Maia is typing...',
      error: 'Connection error. Try again or reach out on WhatsApp.',
    }
  };

  const t = TEXTS[LANG];

  // ============================================================
  // ESTADO
  // ============================================================

  let messages = [];
  let isOpen = false;
  let isLoading = false;

  // Carrega histórico da sessão
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) messages = JSON.parse(saved);
  } catch (e) { /* ignora */ }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch (e) { /* ignora */ }
  }

  // ============================================================
  // ESTILO (injetado inline)
  // ============================================================

  const CSS = `
    #maia-root { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; }
    .maia-bubble {
      position: fixed; bottom: 20px; left: 20px; width: 58px; height: 58px;
      background: linear-gradient(135deg, #1E6BC6 0%, #2E8B57 100%);
      border-radius: 50%; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 6px 20px rgba(30, 107, 198, 0.5);
      cursor: pointer; z-index: 9998; border: none; transition: transform 0.2s;
      animation: maiaPulse 2s ease-in-out infinite;
    }
    .maia-bubble:hover { transform: scale(1.08); }
    .maia-bubble svg { width: 26px; height: 26px; color: white; }
    @keyframes maiaPulse {
      0%,100% { box-shadow: 0 6px 20px rgba(30, 107, 198, 0.5); }
      50% { box-shadow: 0 6px 28px rgba(46, 139, 87, 0.7); }
    }
    .maia-window {
      position: fixed; bottom: 90px; left: 20px; width: 360px; max-width: calc(100vw - 40px);
      height: 540px; max-height: calc(100vh - 120px);
      background: #FFFFFF; border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.3);
      overflow: hidden; z-index: 9999; display: flex; flex-direction: column;
      transform: translateY(20px) scale(0.95); opacity: 0; pointer-events: none;
      transition: transform 0.25s, opacity 0.25s;
    }
    .maia-window.open { transform: translateY(0) scale(1); opacity: 1; pointer-events: all; }
    .maia-header {
      background: linear-gradient(135deg, #1E6BC6 0%, #2E8B57 100%);
      padding: 14px 16px; display: flex; justify-content: space-between; align-items: center;
      flex-shrink: 0;
    }
    .maia-avatar {
      width: 36px; height: 36px; background: rgba(255,255,255,0.2); border-radius: 50%;
      display: flex; align-items: center; justify-content: center; color: white;
      font-weight: 700; font-size: 16px; letter-spacing: -0.3px;
    }
    .maia-header-info { display: flex; align-items: center; gap: 10px; }
    .maia-name { color: white; font-weight: 600; font-size: 14px; line-height: 1.2; }
    .maia-status {
      color: rgba(255,255,255,0.85); font-size: 11px; display: flex; align-items: center; gap: 5px; margin-top: 2px;
    }
    .maia-status-dot { width: 7px; height: 7px; background: #4ADE80; border-radius: 50%; }
    .maia-close {
      background: transparent; border: none; color: white; font-size: 24px;
      cursor: pointer; padding: 4px 8px; line-height: 1; opacity: 0.85;
    }
    .maia-close:hover { opacity: 1; }
    .maia-messages {
      flex: 1; background: #F9FAFB; padding: 16px; overflow-y: auto;
      display: flex; flex-direction: column; gap: 10px;
    }
    .maia-msg { display: flex; flex-direction: column; max-width: 85%; }
    .maia-msg.user { align-self: flex-end; align-items: flex-end; }
    .maia-msg.assistant { align-self: flex-start; }
    .maia-bubble-msg {
      padding: 10px 13px; border-radius: 12px; font-size: 13.5px; line-height: 1.45;
      word-wrap: break-word; white-space: pre-wrap;
    }
    .maia-msg.user .maia-bubble-msg {
      background: #1E6BC6; color: white; border-bottom-right-radius: 4px;
    }
    .maia-msg.assistant .maia-bubble-msg {
      background: #FFFFFF; color: #0A0E1A; border: 1px solid #E5E7EB; border-bottom-left-radius: 4px;
    }
    .maia-msg-time { font-size: 10px; color: #9CA3AF; margin-top: 3px; padding: 0 4px; }
    .maia-wa-btn {
      display: inline-flex; align-items: center; gap: 6px;
      background: #25D366; color: white; padding: 9px 16px; border-radius: 20px;
      font-size: 12.5px; font-weight: 600; text-decoration: none; margin-top: 4px;
      box-shadow: 0 3px 10px rgba(37, 211, 102, 0.3);
    }
    .maia-wa-btn:hover { background: #20BA5A; }
    .maia-typing { display: flex; gap: 4px; padding: 10px 13px; background: white; border-radius: 12px; border: 1px solid #E5E7EB; width: fit-content; }
    .maia-typing span {
      width: 6px; height: 6px; background: #9CA3AF; border-radius: 50%;
      animation: maiaTyping 1.4s infinite;
    }
    .maia-typing span:nth-child(2) { animation-delay: 0.2s; }
    .maia-typing span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes maiaTyping {
      0%,60%,100% { transform: translateY(0); opacity: 0.4; }
      30% { transform: translateY(-4px); opacity: 1; }
    }
    .maia-input-area {
      background: white; padding: 10px 12px; border-top: 1px solid #E5E7EB;
      display: flex; gap: 8px; align-items: center; flex-shrink: 0;
    }
    .maia-input {
      flex: 1; border: 1px solid #E5E7EB; border-radius: 20px;
      padding: 8px 14px; font-size: 13px; outline: none; font-family: inherit;
      transition: border-color 0.2s;
    }
    .maia-input:focus { border-color: #1E6BC6; }
    .maia-send {
      background: #1E6BC6; border: none; color: white; width: 34px; height: 34px;
      border-radius: 50%; cursor: pointer; display: flex; align-items: center;
      justify-content: center; transition: background 0.2s; flex-shrink: 0;
    }
    .maia-send:hover { background: #185FA5; }
    .maia-send:disabled { background: #9CA3AF; cursor: not-allowed; }
    .maia-send svg { width: 15px; height: 15px; }
    .maia-footer {
      background: #F9FAFB; padding: 7px 12px; text-align: center;
      font-size: 9.5px; color: #9CA3AF; border-top: 1px solid #F3F4F6; flex-shrink: 0;
      line-height: 1.4;
    }
    .maia-badge {
      position: absolute; top: -4px; right: -4px; background: #EF4444; color: white;
      font-size: 10px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px;
      border-radius: 10px; display: flex; align-items: center; justify-content: center;
      border: 2px solid white;
    }

    @media (max-width: 480px) {
      .maia-window {
        bottom: 80px; left: 10px; right: 10px; width: auto;
        height: calc(100vh - 100px);
      }
      .maia-bubble { bottom: 15px; left: 15px; width: 52px; height: 52px; }
    }
  `;

  // ============================================================
  // RENDERIZAÇÃO
  // ============================================================

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'maia-root';
  document.body.appendChild(root);

  root.innerHTML = `
    <button class="maia-bubble" aria-label="${t.openHint}" id="maia-toggle">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span class="maia-badge" id="maia-badge" style="display:none">1</span>
    </button>
    <div class="maia-window" id="maia-window" role="dialog" aria-label="Chat Maia">
      <div class="maia-header">
        <div class="maia-header-info">
          <div class="maia-avatar">M</div>
          <div>
            <div class="maia-name">${t.title}</div>
            <div class="maia-status"><span class="maia-status-dot"></span>${t.online}</div>
          </div>
        </div>
        <button class="maia-close" aria-label="${t.closeHint}" id="maia-close-btn">×</button>
      </div>
      <div class="maia-messages" id="maia-messages" aria-live="polite"></div>
      <div class="maia-input-area">
        <input type="text" class="maia-input" id="maia-input" placeholder="${t.placeholder}" maxlength="500" aria-label="${t.placeholder}" />
        <button class="maia-send" id="maia-send" aria-label="${t.sendHint}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>
      <div class="maia-footer">${t.footer}</div>
    </div>
  `;

  const toggleBtn = document.getElementById('maia-toggle');
  const window_ = document.getElementById('maia-window');
  const closeBtn = document.getElementById('maia-close-btn');
  const messagesEl = document.getElementById('maia-messages');
  const input = document.getElementById('maia-input');
  const sendBtn = document.getElementById('maia-send');
  const badge = document.getElementById('maia-badge');

  // ============================================================
  // FUNÇÕES
  // ============================================================

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function renderMessage(msg, showWhatsApp) {
    const time = new Date().toLocaleTimeString(LANG === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });
    const el = document.createElement('div');
    el.className = `maia-msg ${msg.role}`;

    // Escapa HTML mas converte URLs em links clicáveis
    let content = escapeHtml(msg.content);
    content = content.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:#4A90D9;text-decoration:underline;">$1</a>');

    let html = `<div class="maia-bubble-msg">${content}</div>`;
    if (showWhatsApp) {
      html += `<a href="${WHATSAPP_URL}" target="_blank" rel="noopener" class="maia-wa-btn">${t.whatsappButton}</a>`;
    }
    html += `<div class="maia-msg-time">${time}</div>`;
    el.innerHTML = html;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderTyping() {
    const el = document.createElement('div');
    el.className = 'maia-msg assistant';
    el.id = 'maia-typing-indicator';
    el.innerHTML = `<div class="maia-typing"><span></span><span></span><span></span></div>`;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function removeTyping() {
    const el = document.getElementById('maia-typing-indicator');
    if (el) el.remove();
  }

  function renderAllMessages() {
    messagesEl.innerHTML = '';
    if (messages.length === 0) {
      renderMessage({ role: 'assistant', content: t.welcome }, false);
    } else {
      messages.forEach(m => renderMessage(m, false));
    }
  }

  async function sendMessage(text) {
    if (!text.trim() || isLoading) return;

    const userMsg = { role: 'user', content: text.trim() };
    messages.push(userMsg);
    renderMessage(userMsg, false);
    saveHistory();

    input.value = '';
    isLoading = true;
    sendBtn.disabled = true;
    renderTyping();

    try {
      const response = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messages, lang: LANG })
      });

      const data = await response.json();
      removeTyping();

      const assistantMsg = { role: 'assistant', content: data.reply || t.error };
      messages.push(assistantMsg);
      renderMessage(assistantMsg, data.shouldOfferWhatsApp);
      saveHistory();

    } catch (e) {
      removeTyping();
      renderMessage({ role: 'assistant', content: t.error }, true);
    } finally {
      isLoading = false;
      sendBtn.disabled = false;
      input.focus();
    }
  }

  function toggle() {
    isOpen = !isOpen;
    window_.classList.toggle('open', isOpen);
    if (isOpen) {
      badge.style.display = 'none';
      renderAllMessages();
      setTimeout(() => input.focus(), 300);
    }
  }

  // ============================================================
  // EVENTOS
  // ============================================================

  toggleBtn.addEventListener('click', toggle);
  closeBtn.addEventListener('click', toggle);

  sendBtn.addEventListener('click', () => sendMessage(input.value));

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input.value);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) toggle();
  });

  if (messages.length === 0) {
    setTimeout(() => {
      if (!isOpen) badge.style.display = 'flex';
    }, 3000);
  }

})();
