import { mediaUrl } from '../lib/media'
import { useTranslation } from '../lib/preferences';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listOrders, listProducts } from '../api/shop';
import { useAuth } from '../context/useAuth';
import { dateText, idOf, listOf, minPrice, money, shortOrderCode, thumb } from '../lib/format';
import StatusPill from './StatusPill';

import { api } from '../api/client';

const QUICK_PROMPTS = [
  'Best 8K gaming mice',
  'Hall Effect keyboards',
  'Gear under $100',
  'Creator laptops',
  'Warranty & shipping',
];

const FAQ_ITEMS = [
  {
    q: 'Shipping & Express Delivery',
    a: 'Standard shipping is free in this demo. The store can add an estimated delivery date when it dispatches the order.',
  },
  {
    q: 'Product warranty',
    a: 'Check the warranty listed on the product page or send the store a question about your model.',
  },
  {
    q: 'Payment Failure & Atomic Stock Rollback',
    a: 'If a payment attempt is declined, reserved SKU inventory is automatically restored atomically and your cart stays intact so you can retry immediately.',
  },
  {
    q: 'How to Cancel a Pending Order',
    a: 'Open My Orders, select any PENDING order, and click "Cancel order". The items will go back into stock.',
  },
];


export default function SupportChatWidget() {
  const t = useTranslation();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('home'); // 'home' | 'chat' | 'orders' | 'contact'
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaq, setOpenFaq] = useState(null);

  // Live AI Chat state
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Which gear are you looking for? Try a category, a brand, or a budget in USD.',
      products: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const chatEndRef = useRef(null);
  const seqRef = useRef(1);

  const nextId = (prefix) => {
    seqRef.current += 1;
    return `${prefix}-${seqRef.current}`;
  };

  // Orders mini-tracker state
  const [orders, setOrders] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Contact / Leave Message form state
  const [sendingTicket, setSendingTicket] = useState(false);
  const [contactTopic, setContactTopic] = useState('Product Consultation');
  const [contactMsg, setContactMsg] = useState('');
  const [tickets, setTickets] = useState([]);
  const [ticketNotice, setTicketNotice] = useState('');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking, tab]);

  const openOrdersTab = () => {
    setTab('orders');
    if (!isAuthenticated) return;
    setOrdersLoading(true);
    listOrders()
      .then((res) => setOrders(listOf(res)))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  };

  const openContactTab = () => {

    setTicketNotice('');
    setTab('contact');
  };

  const handleSendChat = async (customPrompt) => {
    const queryText = (customPrompt ?? input).trim();
    if (!queryText || thinking) return;

    const userMsg = { id: nextId('u'), sender: 'user', text: queryText };
    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setInput('');
    setThinking(true);
    setTab('chat');

    const lower = queryText.toLowerCase();

    try {
      // Policy / Warranty / Order intents
      if (/(warranty|bảo hành|ship|giao hàng|delivery|return|đổi trả)/.test(lower)) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('a'),
            sender: 'ai',
            text: 'Open your order to find tracking details or request a return. For warranty questions, send the model name in the Contact tab.',
            products: [],
          },
        ]);
        return;
      }

      if (/(order|đơn hàng|cancel|hủy đơn|track|theo dõi)/.test(lower)) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('a'),
            sender: 'ai',
            text: isAuthenticated
              ? 'Open My Orders and enter your order number or carrier tracking code. You can cancel before the store accepts your order or refuse a parcel while it is in transit.'
              : 'Please log in first to track your orders or cancel pending orders. Click Log in at the top right!',
            products: [],
            action: {
              label: isAuthenticated ? 'Open My Orders →' : 'Go to Login →',
              to: isAuthenticated ? '/orders' : '/login',
            },
          },
        ]);
        return;
      }

      // Catalog-aware live AI product recommendation querying real MongoDB API
      const filters = { inStock: 'true', sort: 'featured', page: 1, limit: 3 };

      if (/(mousepad|pad|lót chuột|artisan|glass pad)/.test(lower)) {
        filters.category = 'Mousepads';
      } else if (/(skate|grip|dongle|phụ kiện|accessor)/.test(lower)) {
        filters.category = 'Mouse Accessories';
      } else if (/(mice|mouse|chuột|lamzu|pulsar|razer|8k)/.test(lower)) {
        filters.category = 'Gaming Mice';
      } else if (/(keyboard|bàn phím|wooting|hall effect|rapid trigger|he\b|mech)/.test(lower)) {
        filters.category = 'Keyboards';
      } else if (/(headset|headphone|tai nghe|iem|audio)/.test(lower)) {
        filters.category = 'Headsets';
      } else if (/(chair|ghế|ergonomic|sihoo|andaseat)/.test(lower)) {
        filters.category = 'Ergonomic Chairs';
      } else if (/(laptop|rog|msi|oled|creator)/.test(lower)) {
        filters.category = 'Laptops';
      }

      // Extract optional price ceiling like "under $100", "dưới 150"
      const priceMatch = lower.match(/(?:under|below|max|dưới|<)\s*\$?(\d+)/);
      if (priceMatch) {
        filters.maxPrice = priceMatch[1];
        filters.sort = 'price_desc';
      }

      // Specific brand keyword fallback if no category matched
      if (!filters.category && !filters.maxPrice) {
        const cleaned = queryText.replace(/[?!.,]/g, '').trim();
        if (cleaned.length >= 2 && cleaned.length <= 28) {
          filters.q = cleaned;
        }
      }

      const res = await listProducts(filters);
      let found = listOf(res);

      // Fallback to best-sellers if strict query returned empty
      if (found.length === 0 && filters.q) {
        const fallback = await listProducts({ inStock: 'true', sort: 'featured', page: 1, limit: 3 });
        found = listOf(fallback);
        setMessages((prev) => [
          ...prev,
          {
            id: nextId('a'),
            sender: 'ai',
            text: 'No exact match. Here are other products in stock.',
            products: found,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          sender: 'ai',
          text:
            found.length > 0
              ? 'Here are the available products that match your request.'
              : 'No matching products are currently in stock.',
          products: found,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('a'),
          sender: 'ai',
          text: 'Our live catalog lookup is temporarily busy. You can still browse categories directly or leave a message in the Contact tab!',
          products: [],
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (!open || tab !== 'contact' || !isAuthenticated) return;
    let active = true;
    api('/support/tickets').then(r => { if (active) setTickets(r.items); })
      .catch(e => { if (active) setTicketNotice(e.message); });
    return () => { active = false; };
  }, [open, tab, isAuthenticated]);

  const handleSubmitTicket = async e => {
    e.preventDefault();
    if (!isAuthenticated) { setOpen(false); navigate('/login'); return; }
    if (sendingTicket || !contactMsg.trim()) return;
    setSendingTicket(true);
    try {
      const ticket = await api('/support/tickets', { method: 'POST', body: { topic: contactTopic, message: contactMsg.trim() } });
      setTickets(previous => [ticket, ...previous].slice(0, 20));
      setContactMsg('');
      setTicketNotice('Message received. Read the store reply here.');
    } catch (error) { setTicketNotice(error.message); }
    finally { setSendingTicket(false); }
  };

  const filteredFaqs = FAQ_ITEMS.filter(
    (f) =>
      !faqSearch.trim() ||
      t(f.q).toLowerCase().includes(faqSearch.toLowerCase()) ||
      t(f.a).toLowerCase().includes(faqSearch.toLowerCase())
  );

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end">
      {/* Floating Widget Panel */}
      {open && (
        <div
          role="dialog"
          aria-label={t("ecomut AI Support & Contact Widget")}
          className="mb-3 flex h-[540px] w-[355px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200/90 sm:w-[380px]"
        >
          {/* Gradient Header */}
          <div className="relative bg-gradient-to-br from-[#1e1354] via-[#4624e0] to-[#6d4aff] px-5 pt-4 pb-5 text-white">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-base font-extrabold">
                  {tab === 'home' && t('Hi there 👋')}
                  {tab === 'chat' && t('ecomut gear finder')}
                  {tab === 'orders' && t('Track Your Orders')}
                  {tab === 'contact' && t('Leave Us a Message')}
                </p>
                <p className="mt-0.5 text-xs text-indigo-100/90">
                  {tab === 'home' && t('How can ecomut help you today?')}
                  {tab === 'chat' && t('Live catalog-connected recommendations')}
                  {tab === 'orders' && t('Real-time fulfillment status')}
                  {tab === 'contact' && t('Messages and replies from the store')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t("Close support widget")}
                onClick={() => setOpen(false)}
                className="cursor-pointer rounded-full bg-white/15 px-2 py-1 text-xs font-bold text-white transition hover:bg-white/25"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto bg-[#f7f8fc] p-4">
            {/* TAB 1: HOME */}
            {tab === 'home' && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-slate-200/70">
                  <p className="text-xs font-bold text-slate-900">{t("Talk with ecomut")}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('chat')}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#5532f0] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#4624e0]"
                    >
                      <span>✦</span>
                      <span>{t("Gear finder")}</span>
                    </button>
                    <button
                      type="button"
                      title={t("Leave a direct message")}
                      onClick={openContactTab}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#5532f0] hover:text-[#5532f0]"
                    >
                      {t("✉ Message")}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openOrdersTab}
                  className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-white p-4 text-left shadow-2xs ring-1 ring-slate-200/70 transition hover:ring-[#5532f0]/50"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{t("Track My Order")}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t("Find your order and follow its delivery")}
                    </p>
                  </div>
                  <span className="text-slate-400">›</span>
                </button>

                {/* Searchable Help Center */}
                <div className="rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-slate-200/70">
                  <input
                    value={faqSearch}
                    onChange={(e) => setFaqSearch(e.target.value)}
                    placeholder={t("Search help topics (warranty, shipping…)")}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5532f0] focus:bg-white"
                  />
                  <ul className="mt-2.5 divide-y divide-slate-100">
                    {filteredFaqs.map((item, idx) => (
                      <li key={item.q} className="py-2 first:pt-1 last:pb-0">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                          className="flex w-full cursor-pointer items-center justify-between text-left text-xs font-semibold text-slate-800 hover:text-[#5532f0]"
                        >
                          <span>{t(item.q)}</span>
                          <span className="text-slate-400">{openFaq === idx ? '▾' : '›'}</span>
                        </button>
                        {openFaq === idx && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                            {t(item.a)}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* TAB 2: AI CHAT */}
            {tab === 'chat' && (
              <div className="flex flex-col space-y-3">
                {/* Quick prompt chips */}
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={thinking}
                      onClick={() => handleSendChat(t(chip))}
                      className="cursor-pointer rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4624e0] transition hover:bg-indigo-50"
                    >
                      {t(chip)}
                    </button>
                  ))}
                </div>

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.sender === 'user'
                          ? 'rounded-br-sm bg-[#5532f0] font-medium text-white'
                          : 'rounded-bl-sm bg-white text-slate-800 shadow-2xs ring-1 ring-slate-200/80'
                      }`}
                    >
                      <p>{m.sender === 'user' ? m.text : t(m.text)}</p>

                      {m.action && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate(m.action.to);
                          }}
                          className="mt-2 cursor-pointer rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-[#5532f0] hover:bg-indigo-100"
                        >
                          {t(m.action.label)}
                        </button>
                      )}
                    </div>

                    {m.products && m.products.length > 0 && (
                      <div className="mt-2 w-full space-y-1.5">
                        {m.products.map((p) => {
                          const pid = idOf(p);
                          const img = thumb(p);
                          const price = minPrice(p);
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                navigate(`/products/${pid}`);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-white p-2 text-left shadow-2xs ring-1 ring-slate-200/80 transition hover:ring-[#5532f0]"
                            >
                              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-50 p-1">
                                {img && (
                                  <img src={mediaUrl(img)} alt="" className="h-full w-full object-contain" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {p.name}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {p.brand} · {t(p.category)}
                                </p>
                              </div>
                              <span className="shrink-0 text-xs font-extrabold text-[#5532f0]">
                                {price != null ? money(price) : t('View')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}

                {thinking && (
                  <div className="self-start rounded-2xl rounded-bl-sm bg-white px-3.5 py-2 text-xs text-slate-500 ring-1 ring-slate-200/80">
                    {t("Searching live catalog…")}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            )}

            {/* TAB 3: LIVE ORDERS */}
            {tab === 'orders' && (
              <div>
                {!isAuthenticated ? (
                  <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/70">
                    <p className="text-xs font-bold text-slate-900">{t("Sign in to track your orders")}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {t("View live fulfillment progress and self-cancel pending orders.")}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/login', { state: { from: '/orders' } });
                      }}
                      className="mt-3 cursor-pointer rounded-xl bg-[#5532f0] px-4 py-2 text-xs font-bold text-white hover:bg-[#4624e0]"
                    >
                      {t("Log in now")}
                    </button>
                  </div>
                ) : ordersLoading ? (
                  <p className="py-6 text-center text-xs text-slate-500">{t("Loading your orders…")}</p>
                ) : !orders || orders.length === 0 ? (
                  <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/70">
                    <p className="text-xs font-bold text-slate-900">{t("No orders yet")}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {t("Your placed orders will show live status right here.")}
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {orders.slice(0, 5).map((o) => (
                      <li key={idOf(o)}>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate(`/orders/${idOf(o)}`);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-white p-3.5 text-left shadow-2xs ring-1 ring-slate-200/80 transition hover:ring-[#5532f0]"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {t("Order")} {shortOrderCode(o)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {dateText(o.createdAt)}
                            </p>
                            <div className="mt-1.5">
                              <StatusPill status={o.status} />
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-extrabold text-[#5532f0]">
                              {money(o.totalAmount)}
                            </p>
                            <span className="text-[11px] text-slate-400">{t("Details ›")}</span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* TAB 4: LEAVE MESSAGE / CONTACT */}
            {tab === 'contact' && (
              <div className="space-y-3">
                <form
                  onSubmit={handleSubmitTicket}
                  className="space-y-2.5 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-slate-200/70"
                >
                  <select
                    value={contactTopic}
                    onChange={(e) => setContactTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5532f0]"
                  >
                    <option value="Product Consultation">{t("Product Consultation")}</option>
                    <option value="Order &amp; Shipping Support">{t("Order & Shipping Support")}</option>
                    <option value="Warranty Claim">{t("Warranty Claim")}</option>
                    <option value="Bulk / Esports Team Inquiry">{t("Bulk / Esports Team Inquiry")}</option>
                  </select>
                  <textarea
                    required={isAuthenticated} maxLength={1500}
                    rows={3}
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    placeholder={t("Leave your message or question for our gear specialists…")}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5532f0]"
                  />
                  <button
                    type="submit" disabled={sendingTicket}
                    className="w-full cursor-pointer rounded-xl bg-[#5532f0] py-2.5 text-xs font-bold text-white transition hover:bg-[#4624e0]"
                  >
                    {t(isAuthenticated ? "Send Message" : "Log in to contact the store")}
                  </button>
                  {ticketNotice && (
                    <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700">
                      {t(ticketNotice)}
                    </p>
                  )}
                </form>

                {tickets.length > 0 && (
                  <div className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-bold text-slate-700 uppercase">
                      {t("Your Recent Messages (")}{tickets.length})
                    </p>
                    <ul className="mt-2 space-y-2">
                      {tickets.slice(0, 3).map((ticket) => (
                        <li key={ticket.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>#{ticket.id.slice(-6).toUpperCase()} · {t(ticket.topic)}</span>
                            <span className="text-emerald-600">{t(ticket.reply ? 'Answered' : 'Received')}</span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-slate-600">{ticket.message}</p>{ticket.reply && <p className="mt-2"><strong>{t('Store reply')}</strong> · {ticket.reply}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Chat Input Bar (visible on AI Chat tab) */}
          {tab === 'chat' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("Ask AI about mice, keyboards, budget…")}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5532f0] focus:bg-white"
              />
              <button
                type="submit"
                disabled={thinking || !input.trim()}
                className="cursor-pointer rounded-xl bg-[#5532f0] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#4624e0] disabled:opacity-45"
              >
                {t("Send")}
              </button>
            </form>
          )}

          {/* 4-Tab Bottom Bar (Phong Cach Xanh style) */}
          <nav
            aria-label={t("Support widget navigation")}
            className="grid grid-cols-4 border-t border-slate-200 bg-white text-[11px] font-semibold"
          >
            {[
              { id: 'home', label: 'Home', icon: '⌂' },
              { id: 'chat', label: 'Gear finder', icon: '✦' },
              { id: 'orders', label: 'Orders', icon: '📦' },
              { id: 'contact', label: 'Contact', icon: '✉' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'contact') openContactTab();
                  else if (item.id === 'orders') openOrdersTab();
                  else setTab(item.id);
                }}
                className={`flex cursor-pointer flex-col items-center gap-0.5 py-2.5 transition ${
                  tab === item.id
                    ? 'border-t-2 border-[#5532f0] text-[#5532f0]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span className="text-sm leading-none">{item.icon}</span>
                <span>{t(item.label)}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* Floating Circular Launcher Button */}
      <button
        type="button"
        aria-label={t(open ? 'Close AI support chat' : 'Open AI support chat')}
        onClick={() => setOpen((o) => !o)}
        className="group relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#5532f0] to-[#321ab8] text-white shadow-xl shadow-[#5532f0]/35 transition hover:scale-105 hover:brightness-110"
      >
        {open ? (
          <span className="text-xl font-bold">⌄</span>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path
              d="M21 11.5C21 16.1944 16.9706 20 12 20C10.51 20 9.104 19.658 7.868 19.054L3 20.5L4.356 16.582C3.498 15.146 3 13.385 3 11.5C3 6.80558 7.02944 3 12 3C16.9706 3 21 6.80558 21 11.5Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <circle cx="9" cy="11.5" r="1.1" fill="currentColor" />
            <circle cx="12" cy="11.5" r="1.1" fill="currentColor" />
            <circle cx="15" cy="11.5" r="1.1" fill="currentColor" />
          </svg>
        )}
        {!open && (
          <span className="absolute right-0.5 bottom-0.5 flex h-3.5 w-3.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" />
          </span>
        )}
      </button>
    </div>
  );
}
