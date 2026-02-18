import React from 'react';
import { Plus, MessageSquare, Menu, PanelLeftClose, Trash2, Sun, Moon, LogOut } from 'lucide-react';
import { ChatSession, UserProfile } from '../types';

interface SidebarProps {
  isOpen: boolean;
  toggleSidebar: () => void;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (e: React.MouseEvent, id: string) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  user: UserProfile | null;
  onLogout: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  toggleSidebar,
  sessions,
  currentSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  isDarkMode,
  toggleTheme,
  user,
  onLogout
}) => {
  if (!isOpen) {
    return (
      <div className="absolute top-4 left-4 z-20 md:hidden">
        <button
          onClick={toggleSidebar}
          className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white rounded-md bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <Menu size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className={`
      fixed inset-y-0 left-0 z-30 bg-gray-50 dark:bg-gray-900 w-[260px] flex flex-col transition-transform duration-300 ease-in-out border-r border-gray-200 dark:border-white/5
      ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      md:relative md:translate-x-0
    `}>
      <div className="p-3 flex items-center justify-between">
         {/* Close button for mobile */}
         <button 
           onClick={toggleSidebar}
           className="md:hidden p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
         >
           <PanelLeftClose size={20} />
         </button>
         
         <button
           onClick={toggleSidebar}
           className="hidden md:block p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
           title="Close Sidebar"
         >
           <PanelLeftClose size={20} />
         </button>
      </div>

      <div className="px-3 pb-2">
        <button
          onClick={onNewChat}
          className="flex items-center gap-3 w-full px-3 py-3 rounded-lg bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 text-sm text-gray-900 dark:text-white transition-colors border border-gray-200 dark:border-white/10 shadow-sm"
        >
          <div className="bg-black dark:bg-white text-white dark:text-black p-0.5 rounded-full">
             <Plus size={14} strokeWidth={3} />
          </div>
          <span className="font-medium">New chat</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 scrollbar-thin">
        <div className="text-xs font-medium text-gray-500 dark:text-gray-500 mb-2 px-2">History</div>
        <div className="flex flex-col gap-2">
          {sessions.length === 0 && (
             <div className="text-center mt-10 text-gray-500 dark:text-gray-600 text-sm">
               No recent chats
             </div>
          )}
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`
                group flex items-center gap-3 px-3 py-3 rounded-lg text-sm cursor-pointer transition-colors relative
                ${currentSessionId === session.id 
                  ? 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white' 
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white'}
              `}
              onClick={() => onSelectSession(session.id)}
            >
              <MessageSquare size={16} className={currentSessionId === session.id ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'} />
              <div className="flex-1 truncate pr-6">
                {session.title || "New Chat"}
              </div>
              <button
                onClick={(e) => onDeleteSession(e, session.id)}
                className="absolute right-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                title="Delete chat"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 border-t border-gray-200 dark:border-white/5 space-y-2">
        {user && (
          <div className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer group relative">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs uppercase">
              {user.username.substring(0, 2)}
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.username}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.email}</div>
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); onLogout(); }}
              className="absolute right-2 p-1.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 bg-white dark:bg-gray-800 rounded-md shadow-sm"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
          </div>
        )}

        <button 
          onClick={toggleTheme}
          className="flex items-center gap-3 px-2 py-2 w-full rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-300"
        >
          {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          <span className="text-sm">{isDarkMode ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;