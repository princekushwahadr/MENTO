import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  User,
  Trash2,
  BookOpen,
  Lightbulb,
  HelpCircle,
  Calculator,
} from 'lucide-react';
import Markdown from 'react-markdown';
import { api } from '../services/api';
import { ChatMessage } from '../types';

interface AIAssistantPageProps {
  initialQuestion?: string;
}

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({ initialQuestion }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState(initialQuestion || '');
  const [isLoading, setIsLoading] = useState(false);
  const [activeSubject, setActiveSubject] = useState('Physics');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const fetchChatHistory = async () => {
    try {
      const res = await api.get<{ messages: ChatMessage[] }>('/chat/history');
      if (res.messages && res.messages.length > 0) {
        setMessages(res.messages);
      } else {
        // Welcome greeting from AI Tutor
        setMessages([
          {
            id: 'welcome',
            userId: 'user',
            role: 'assistant',
            content:
              "👋 **Hello! I'm your Mento AI Cognitive Coach.**\n\nI can help you understand tough concepts, derive formulas step-by-step, generate mnemonics, or solve practice problems. What topic are you working on today?",
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } catch (e) {
      console.error('Failed to load chat history:', e);
    }
  };

  useEffect(() => {
    fetchChatHistory();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || inputMessage;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      userId: 'current',
      role: 'user',
      content: textToSend,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const res = await api.post<{ response: string }>('/chat/message', {
        message: textToSend,
        subject: activeSubject,
      });

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        userId: 'current',
        role: 'assistant',
        content: res.response,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      console.error('Chat error:', e);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          userId: 'current',
          role: 'assistant',
          content: '⚠️ Failed to connect to AI Tutor. Please try again in a moment.',
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.delete('/chat/history');
      setMessages([
        {
          id: 'cleared',
          userId: 'user',
          role: 'assistant',
          content: 'Chat history cleared. How can I help you study today?',
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (e) {
      console.error('Clear chat error:', e);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-4 flex flex-col h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 font-outfit">24/7 AI Cognitive Coach</h1>
            <p className="text-xs text-slate-500">Grounded in your syllabus, exam timeline, and weak topics.</p>
          </div>
        </div>

        <button
          onClick={handleClearHistory}
          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-xl transition"
          title="Clear Conversation"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Suggested Prompt Chips */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
          <Lightbulb className="w-3 h-3 text-amber-500" /> Prompts:
        </span>
        <button
          onClick={() => handleSendMessage('Explain Lenz\'s Law and Faraday\'s Law with a simple everyday analogy')}
          className="px-3 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 text-xs font-semibold transition"
        >
          💡 Explain with an analogy
        </button>
        <button
          onClick={() => handleSendMessage('Give me 3 tricky exam-style practice questions with explanations')}
          className="px-3 py-1 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/60 text-xs font-semibold transition"
        >
          🎯 3 Tricky Exam Questions
        </button>
        <button
          onClick={() => handleSendMessage('What are the top 3 high-yield formulas I need to remember for Physics?')}
          className="px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60 text-xs font-semibold transition"
        >
          📐 High-yield Formulas
        </button>
      </div>

      {/* Chat Messages Log */}
      <div className="flex-1 bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-xs overflow-y-auto space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                  isUser ? 'bg-slate-900 text-white' : 'bg-indigo-600 text-white shadow-xs'
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[85%] sm:max-w-[75%] p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  isUser
                    ? 'bg-slate-900 text-white rounded-tr-none'
                    : 'bg-slate-50 border border-slate-200/80 text-slate-900 rounded-tl-none'
                }`}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="markdown-body space-y-2 prose prose-slate max-w-none text-xs sm:text-sm">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 animate-spin" />
              <span>Mento AI is reasoning & formatting solution...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Message Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="p-2 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center gap-2 shrink-0"
      >
        <input
          id="chat-user-input"
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="Ask a question, request a derivation, or paste a problem..."
          className="flex-1 text-xs sm:text-sm px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-none"
        />
        <button
          id="chat-send-btn"
          type="submit"
          disabled={isLoading || !inputMessage.trim()}
          className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
