import React, { useState } from 'react';
import { ChatItem, EmojiReaction, peerMultiplayer } from '../engine/peerMultiplayer';
import { X, Send, Smile } from 'lucide-react';

interface ChatOverlayProps {
  chatMessages: ChatItem[];
  activeEmojis: EmojiReaction[];
  currentPlayerName: string;
  currentPlayerColor: string;
  onClose: () => void;
}

const QUICK_EMOJIS = ['🔥', '💥', '💀', '😱', '👑', '🎯', '👏', '😎'];

export const ChatOverlay: React.FC<ChatOverlayProps> = ({
  chatMessages,
  activeEmojis,
  currentPlayerName,
  currentPlayerColor,
  onClose,
}) => {
  const [inputText, setInputText] = useState('');

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    peerMultiplayer.sendChat(inputText.trim(), currentPlayerName, currentPlayerColor);
    setInputText('');
  };

  const handleSendEmoji = (emoji: string) => {
    peerMultiplayer.sendEmoji(emoji, currentPlayerName);
  };

  return (
    <>
      {/* Floating Animated Emojis on Board */}
      <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
        {activeEmojis.map((e) => (
          <div
            key={e.id}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 text-4xl animate-bounce"
            style={{
              animationDuration: '1.2s',
            }}
          >
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-white bg-black/60 px-2 py-0.5 rounded-full mb-1">
                {e.senderName}
              </span>
              <span className="text-5xl">{e.emoji}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Slide-in Chat Drawer */}
      <div className="fixed bottom-0 right-0 w-full sm:w-80 h-96 z-50 bg-slate-900/95 border-t sm:border-l border-slate-700/80 rounded-t-3xl sm:rounded-tl-3xl shadow-2xl backdrop-blur-md flex flex-col p-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Smile className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Live Chat & Reactions</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Emojis Bar */}
        <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              onClick={() => handleSendEmoji(emoji)}
              className="text-xl hover:scale-130 transition-transform active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Message list */}
        <div className="flex-1 overflow-y-auto py-2 space-y-2 text-xs scrollbar-none">
          {chatMessages.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No messages yet. Say hi!</p>
          ) : (
            chatMessages.map((msg) => (
              <div key={msg.id} className="p-2 rounded-xl bg-slate-800/60 border border-slate-700/40">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="font-bold" style={{ color: msg.senderColor }}>
                    {msg.senderName}
                  </span>
                  <span className="text-[10px] text-slate-500">{msg.time}</span>
                </div>
                <p className="text-slate-200 break-words">{msg.text}</p>
              </div>
            ))
          )}
        </div>

        {/* Input bar */}
        <form onSubmit={handleSendChat} className="pt-2 flex gap-2">
          <input
            type="text"
            maxLength={100}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
};
