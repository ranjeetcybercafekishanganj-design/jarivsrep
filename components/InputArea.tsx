import React, { useState, useRef, useEffect } from 'react';
import { SendHorizontal, Paperclip, X, Image as ImageIcon, StopCircle, Mic, MicOff, FileCode, FileArchive, Sparkles } from 'lucide-react';
import { Attachment, AppMode } from '../types';
import JSZip from 'jszip';

interface InputAreaProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  isLoading: boolean;
  onStop: () => void;
  activeMode?: AppMode;
}

const InputArea: React.FC<InputAreaProps> = ({ onSend, isLoading, onStop, activeMode }) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [text]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if ((!text.trim() && attachments.length === 0) || isLoading) return;
    onSend(text, attachments);
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const processFile = async (file: File) => {
    // Images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        setAttachments(prev => [...prev, {
          mimeType: file.type,
          data: base64,
          type: 'image',
          fileName: file.name
        }]);
      };
      reader.readAsDataURL(file);
    }
    // PDF
    else if (file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        setAttachments(prev => [...prev, {
          mimeType: file.type,
          data: base64,
          type: 'pdf',
          fileName: file.name
        }]);
      };
      reader.readAsDataURL(file);
    }
    // ZIP Files
    else if (file.name.endsWith('.zip') || file.type.includes('zip')) {
      try {
        const zip = await JSZip.loadAsync(file);
        let combinedText = "";
        let fileCount = 0;
        
        // Iterate through files in zip
        const entries = Object.keys(zip.files);
        for (const filename of entries) {
           const zipEntry = zip.files[filename];
           if (zipEntry.dir) continue;
           
           // Simple check for text-readable extensions
           if (/\.(txt|md|js|ts|tsx|jsx|py|html|css|json|java|c|cpp|h)$/i.test(filename)) {
             const content = await zipEntry.async("string");
             combinedText += `\n--- START OF FILE ${filename} ---\n${content}\n--- END OF FILE ${filename} ---\n`;
             fileCount++;
           }
        }
        
        if (combinedText) {
          setAttachments(prev => [...prev, {
             mimeType: 'text/plain',
             data: combinedText,
             type: 'text',
             fileName: `${file.name} (Extracted ${fileCount} files)`
          }]);
        } else {
          alert("No text-readable files found in the ZIP.");
        }
      } catch (err) {
        console.error("Error reading zip", err);
        alert("Failed to read ZIP file.");
      }
    }
    // Text/Code Files (Fallback)
    else {
      // Try reading as text
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setAttachments(prev => [...prev, {
          mimeType: 'text/plain',
          data: content,
          type: 'text',
          fileName: file.name
        }]);
      };
      reader.readAsText(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      Array.from(e.target.files).forEach(file => processFile(file));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        alert("Your browser does not support speech recognition.");
        return;
      }
      
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (event: any) => {
        setIsListening(false);
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setText(prev => prev + (prev ? ' ' : '') + transcript);
      };

      recognitionRef.current = recognition;
      recognition.start();
    }
  };

  // Quick Action for Study Mode
  const insertStudyPrompt = () => {
    setText(prev => (prev ? prev + "\n" : "") + "Provide a step-by-step breakdown of: ");
    textareaRef.current?.focus();
  };

  return (
    <div className="absolute bottom-0 left-0 w-full bg-white dark:bg-[#212121] pt-2 pb-6 px-4 transition-colors duration-300">
      <div className="max-w-3xl mx-auto relative">
        {/* Quick Actions Overlay (e.g. Study Mode) */}
        {activeMode === AppMode.STUDY && !text && attachments.length === 0 && (
          <div className="absolute -top-12 left-0 flex gap-2 overflow-x-auto pb-2 w-full">
            <button
              onClick={insertStudyPrompt}
              className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 rounded-full text-xs font-medium border border-indigo-100 dark:border-indigo-800/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors shadow-sm"
            >
              <Sparkles size={14} />
              Step-by-step breakdown
            </button>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex gap-3 mb-3 overflow-x-auto py-2">
            {attachments.map((att, idx) => (
              <div key={idx} className="relative group shrink-0">
                <div className="w-16 h-16 rounded-xl border border-gray-200 dark:border-gray-600 overflow-hidden bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
                  {att.type === 'image' ? (
                    <img 
                      src={`data:${att.mimeType};base64,${att.data}`} 
                      className="w-full h-full object-cover opacity-70"
                      alt="preview"
                    />
                  ) : att.type === 'text' ? (
                     <FileCode className="text-gray-500 dark:text-gray-400" size={24} />
                  ) : (
                     <FileArchive className="text-gray-500 dark:text-gray-400" size={24} />
                  )}
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-[10px] text-white truncate px-1 text-center">
                  {att.fileName}
                </div>
                <button
                  onClick={() => removeAttachment(idx)}
                  className="absolute -top-1 -right-1 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full p-0.5 hover:bg-red-100 hover:text-red-500 dark:hover:bg-gray-600 border border-gray-300 dark:border-gray-500"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative flex items-end w-full p-3 bg-gray-50 dark:bg-[#2f2f2f] rounded-2xl border border-gray-200 dark:border-gray-600/50 shadow-sm dark:shadow-lg focus-within:border-gray-300 dark:focus-within:border-gray-500/80 transition-colors">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileSelect}
            multiple
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 mr-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
            title="Attach Files (Images, Code, Zip, PDF)"
          >
            <Paperclip size={20} />
          </button>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={activeMode === AppMode.STUDY ? "Ask a study question..." : "Message JARVIS..."}
            className="flex-1 max-h-[200px] bg-transparent border-0 resize-none text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:ring-0 py-2 scrollbar-thin"
            rows={1}
            disabled={isLoading}
          />
          
          <button
             onClick={toggleListening}
             className={`p-2 ml-1 rounded-full transition-colors ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
             title="Voice Input"
          >
             {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <button
            onClick={isLoading ? onStop : handleSend}
            disabled={(!text.trim() && attachments.length === 0) && !isLoading}
            className={`p-2 ml-2 rounded-lg transition-all duration-200 ${
              (text.trim() || attachments.length > 0 || isLoading)
                ? 'bg-black dark:bg-white text-white dark:text-black hover:opacity-80'
                : 'bg-transparent text-gray-400 dark:text-gray-500 cursor-not-allowed'
            }`}
          >
            {isLoading ? <StopCircle size={20} /> : <SendHorizontal size={20} />}
          </button>
        </div>
        <div className="text-center mt-2 text-xs text-gray-500 dark:text-gray-500">
          JARVIS can make mistakes. Check important info.
        </div>
      </div>
    </div>
  );
};

export default InputArea;