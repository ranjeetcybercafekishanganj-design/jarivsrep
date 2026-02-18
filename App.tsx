import React, { useState, useEffect } from 'react';
import { ChevronDown, Search, Trash2, X, GraduationCap, Image as ImageIcon, MessageSquare, Volume2, VolumeX, ChevronUp, ChevronDown as ChevronDownIcon } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import InputArea from './components/InputArea';
import AuthScreen from './components/AuthScreen';
import { Message, Role, Attachment, ChatSession, ModelType, MODELS, AppMode, UserProfile } from './types';
import { streamResponse, generateTitle } from './services/geminiService';

const App: React.FC = () => {
  // Auth State
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('jarvis_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = localStorage.getItem('jarvis_sessions');
    return saved ? JSON.parse(saved) : [];
  });
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  
  // Persist Model Selection
  const [selectedModel, setSelectedModel] = useState<ModelType>(() => {
    const saved = localStorage.getItem('jarvis_selected_model');
    // Verify it's a valid model, otherwise default
    const isValid = Object.values(ModelType).includes(saved as ModelType);
    return isValid ? (saved as ModelType) : ModelType.FLASH;
  });

  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeMode, setActiveMode] = useState<AppMode>(AppMode.CHAT);
  
  // Theme state
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('jarvis_theme');
    return saved ? saved === 'dark' : true; 
  });

  // Search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const [currentSearchIndex, setCurrentSearchIndex] = useState(-1);

  // TTS State
  const [isTTSEnabled, setIsTTSEnabled] = useState(false);

  // Apply theme class
  useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      localStorage.setItem('jarvis_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('jarvis_theme', 'light');
    }
  }, [isDarkMode]);

  // Save selected model
  useEffect(() => {
    localStorage.setItem('jarvis_selected_model', selectedModel);
  }, [selectedModel]);

  // Initialize a new session if none exists or loaded
  useEffect(() => {
    if (user) {
      if (sessions.length === 0 && !currentSessionId) {
        createNewSession();
      } else if (sessions.length > 0 && !currentSessionId) {
        setCurrentSessionId(sessions[0].id);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    localStorage.setItem('jarvis_sessions', JSON.stringify(sessions));
  }, [sessions]);

  // Search Logic
  useEffect(() => {
    if (!searchQuery || !currentSessionId) {
      setSearchResults([]);
      setCurrentSearchIndex(-1);
      return;
    }
    const session = sessions.find(s => s.id === currentSessionId);
    if (session) {
      const matches = session.messages
        .filter(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
        .map(m => m.id);
      setSearchResults(matches);
      if (matches.length > 0) {
        // Jump to the last match (most recent) by default
        setCurrentSearchIndex(matches.length - 1);
      } else {
        setCurrentSearchIndex(-1);
      }
    }
  }, [searchQuery, currentSessionId, sessions]); // Re-run if sessions update (new messages)

  const handleNextSearch = () => {
    if (searchResults.length === 0) return;
    setCurrentSearchIndex(prev => (prev + 1) % searchResults.length);
  };

  const handlePrevSearch = () => {
    if (searchResults.length === 0) return;
    setCurrentSearchIndex(prev => (prev - 1 + searchResults.length) % searchResults.length);
  };

  // Text-to-Speech Helper
  const speakText = (text: string) => {
    if (!isTTSEnabled) return;
    
    // Stop any current speaking
    window.speechSynthesis.cancel();
    
    // Filter out markdown symbols for cleaner speech
    const cleanText = text.replace(/[*#`_]/g, '');
    
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.name.includes("Google US English")) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;
    
    window.speechSynthesis.speak(utterance);
  };

  const currentSession = sessions.find(s => s.id === currentSessionId);
  const currentMessages = currentSession?.messages || [];

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      model: selectedModel,
      mode: activeMode,
      updatedAt: Date.now()
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
    setSearchQuery('');
    setShowSearch(false);
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== id);
      if (currentSessionId === id) {
        if (filtered.length > 0) setCurrentSessionId(filtered[0].id);
        else createNewSession();
      }
      return filtered;
    });
  };

  const handleClearChat = () => {
    if (!currentSessionId) return;
    if (window.confirm("Are you sure you want to clear all messages in this chat?")) {
       setSessions(prev => prev.map(s => {
         if (s.id === currentSessionId) {
           return { ...s, messages: [], updatedAt: Date.now() };
         }
         return s;
       }));
    }
  };

  const handleSendMessage = async (text: string, attachments: Attachment[]) => {
    if (!currentSessionId) return;

    // Create User Message
    const userMsg: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      text: text,
      attachments: attachments,
      timestamp: Date.now()
    };

    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        return {
          ...s,
          messages: [...s.messages, userMsg],
          updatedAt: Date.now()
        };
      }
      return s;
    }));

    setIsGenerating(true);

    const aiMsgId = (Date.now() + 1).toString();
    const aiMsgPlaceholder: Message = {
      id: aiMsgId,
      role: Role.MODEL,
      text: '',
      isStreaming: true,
      timestamp: Date.now() + 1
    };

    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        return { ...s, messages: [...s.messages, aiMsgPlaceholder] };
      }
      return s;
    }));

    try {
      const sessionForApi = sessions.find(s => s.id === currentSessionId);
      const previousMessages = currentMessages; 
      
      let fullResponseText = "";
      
      // Call API
      await streamResponse(
        selectedModel,
        previousMessages,
        text,
        attachments,
        activeMode,
        (chunkText, generatedImages) => {
           fullResponseText = chunkText;
           setSessions(prev => prev.map(s => {
             if (s.id === currentSessionId) {
               const updatedMessages = s.messages.map(m => {
                 if (m.id === aiMsgId) {
                   return { 
                     ...m, 
                     text: chunkText,
                     generatedImages: generatedImages 
                   };
                 }
                 return m;
               });
               return { ...s, messages: updatedMessages };
             }
             return s;
           }));
        }
      );

      // Finalize
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          const updatedMessages = s.messages.map(m => {
            if (m.id === aiMsgId) {
               return { ...m, isStreaming: false };
            }
            return m;
          });
          
          let newTitle = s.title;
          if (s.messages.length <= 1 && s.title === 'New Chat') {
             generateTitle(text).then(title => {
               setSessions(curr => curr.map(sess => 
                 sess.id === currentSessionId ? { ...sess, title } : sess
               ));
             });
          }

          return { ...s, messages: updatedMessages, title: newTitle };
        }
        return s;
      }));
      
      // Speak Result
      if (isTTSEnabled && fullResponseText) {
        speakText(fullResponseText);
      }

    } catch (error) {
      console.error("Failed to generate response", error);
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          return {
            ...s,
            messages: s.messages.map(m => 
              m.id === aiMsgId ? { ...m, text: "Sorry, I encountered an error processing your request.", isStreaming: false, isError: true } : m
            )
          };
        }
        return s;
      }));
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const handleLogout = () => {
    localStorage.removeItem('jarvis_user');
    setUser(null);
  };

  if (!user) {
    return <AuthScreen onLogin={setUser} />;
  }

  return (
    <div className="flex h-screen bg-white dark:bg-[#212121] text-gray-900 dark:text-gray-100 overflow-hidden font-sans transition-colors duration-300">
      <Sidebar
        isOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={(id) => {
          setCurrentSessionId(id);
          if (window.innerWidth < 768) setIsSidebarOpen(false);
          setSearchQuery('');
          setShowSearch(false);
        }}
        onNewChat={createNewSession}
        onDeleteSession={deleteSession}
        isDarkMode={isDarkMode}
        toggleTheme={() => setIsDarkMode(!isDarkMode)}
        user={user}
        onLogout={handleLogout}
      />

      <main className="flex-1 flex flex-col relative h-full">
        {/* Responsive Header */}
        <div className="absolute top-0 left-0 w-full z-10 flex flex-col gap-3 bg-white/95 dark:bg-[#212121]/95 backdrop-blur-md border-b border-gray-200 dark:border-white/5 p-3 shadow-sm transition-colors pointer-events-auto">
           
           <div className="flex justify-between items-center w-full">
             <div className="flex items-center gap-3">
               {/* Mobile Sidebar Toggle Spacer */}
               <div className="w-8 md:hidden"></div>

               {/* Model Selector */}
               <div className="relative">
                 <button 
                   onClick={() => setIsModelMenuOpen(!isModelMenuOpen)}
                   className="flex items-center gap-2 text-sm md:text-base font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 px-3 py-1.5 rounded-lg transition-colors"
                   disabled={activeMode !== AppMode.CHAT && activeMode !== AppMode.STUDY} 
                 >
                   <span>{MODELS.find(m => m.id === selectedModel)?.name}</span>
                   <ChevronDown size={14} className={`text-gray-500 transition-transform ${isModelMenuOpen ? 'rotate-180' : ''}`} />
                 </button>

                 {isModelMenuOpen && (
                   <div className="absolute top-full left-0 mt-2 w-56 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100">
                     {MODELS.map(model => (
                       <button
                         key={model.id}
                         onClick={() => {
                           setSelectedModel(model.id);
                           setIsModelMenuOpen(false);
                         }}
                         className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 flex flex-col gap-1 transition-colors"
                       >
                         <span className={`text-sm font-medium ${selectedModel === model.id ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'}`}>
                           {model.name}
                         </span>
                         <span className="text-[10px] text-gray-500 dark:text-gray-500 uppercase tracking-wide">{model.description}</span>
                       </button>
                     ))}
                   </div>
                 )}
               </div>
             </div>

             {/* Right Side Tools */}
             <div className="flex items-center gap-1">
               <button
                 onClick={() => {
                   if (isTTSEnabled) window.speechSynthesis.cancel();
                   setIsTTSEnabled(!isTTSEnabled);
                 }}
                 className={`p-2 rounded-lg transition-colors ${isTTSEnabled ? 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                 title={isTTSEnabled ? "Disable Read Aloud" : "Enable Read Aloud"}
               >
                 {isTTSEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
               </button>

               {showSearch ? (
                 <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg px-2 py-1 animate-in slide-in-from-right-5 fade-in duration-200">
                   <div className="flex items-center gap-1 border-r border-gray-300 dark:border-gray-600 pr-2 mr-2">
                     <Search size={14} className="text-gray-400" />
                     <input 
                        type="text" 
                        placeholder="Find..." 
                        className="bg-transparent border-0 focus:ring-0 text-sm w-24 md:w-32 text-gray-700 dark:text-gray-200 placeholder-gray-400 p-1"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus
                     />
                   </div>
                   
                   <div className="flex items-center gap-1 text-xs text-gray-500 mr-2 min-w-[30px] justify-center font-mono">
                     {searchResults.length > 0 ? `${currentSearchIndex + 1}/${searchResults.length}` : '0/0'}
                   </div>

                   <button 
                     onClick={handlePrevSearch} 
                     disabled={searchResults.length === 0}
                     className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-30"
                   >
                     <ChevronUp size={14} />
                   </button>
                   <button 
                     onClick={handleNextSearch} 
                     disabled={searchResults.length === 0}
                     className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-30"
                   >
                     <ChevronDownIcon size={14} />
                   </button>
                   <button 
                     onClick={() => { setShowSearch(false); setSearchQuery(''); }} 
                     className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded ml-1"
                   >
                     <X size={14} />
                   </button>
                 </div>
               ) : (
                 <button 
                   onClick={() => setShowSearch(true)}
                   className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                   title="Search in chat"
                 >
                   <Search size={18} />
                 </button>
               )}

               <button 
                 onClick={handleClearChat}
                 className="p-2 text-gray-500 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20 dark:hover:text-red-400 rounded-lg transition-colors"
                 title="Clear Chat"
               >
                 <Trash2 size={18} />
               </button>
             </div>
           </div>

           {/* Mode Selector */}
           <div className="flex w-full overflow-x-auto scrollbar-none gap-2 pb-1">
              {[
                { id: AppMode.CHAT, icon: MessageSquare, label: 'Chat' },
                { id: AppMode.SEARCH, icon: Search, label: 'Search' },
                { id: AppMode.STUDY, icon: GraduationCap, label: 'Study' },
                { id: AppMode.IMAGE, icon: ImageIcon, label: 'Image' },
              ].map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setActiveMode(mode.id)}
                  className={`
                    flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border
                    ${activeMode === mode.id 
                      ? 'bg-black dark:bg-white text-white dark:text-black border-transparent shadow-sm' 
                      : 'bg-transparent text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'}
                  `}
                >
                  <mode.icon size={13} />
                  {mode.label}
                </button>
              ))}
           </div>
        </div>

        <ChatArea 
          messages={currentMessages} 
          isGenerating={isGenerating} 
          searchQuery={searchQuery}
          focusedMatchId={searchResults[currentSearchIndex]}
        />
        
        <InputArea 
          onSend={handleSendMessage} 
          isLoading={isGenerating} 
          onStop={() => setIsGenerating(false)}
          activeMode={activeMode}
        />
      </main>
    </div>
  );
};

export default App;