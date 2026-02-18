import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Message, Role, ModelType, Attachment, AppMode } from '../types';

let genAI: GoogleGenAI | null = null;

const getClient = (): GoogleGenAI => {
  if (!genAI) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      console.error("API_KEY is not defined in process.env");
      throw new Error("API Key is missing");
    }
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
};

// Helper to convert internal Message type to GenAI API format history
const formatHistory = (messages: Message[]) => {
  return messages.map(msg => ({
    role: msg.role === Role.USER ? 'user' : 'model',
    parts: [
      ...((msg.attachments || []).map(att => {
        // If it's an image or PDF, use inlineData
        if (att.type === 'image' || att.type === 'pdf') {
          return {
            inlineData: {
              mimeType: att.mimeType,
              data: att.data
            }
          };
        } 
        // If it's text/code, send as a text part with context
        else {
          return {
            text: `[File Attachment: ${att.fileName}]\n${att.data}\n`
          };
        }
      })),
      { text: msg.text }
    ]
  }));
};

export const streamResponse = async (
  modelId: string,
  history: Message[],
  newMessageText: string,
  attachments: Attachment[],
  mode: AppMode,
  onChunk: (text: string, images?: string[]) => void
): Promise<string> => {
  const client = getClient();
  
  // Configuration based on Mode
  let activeModel = modelId;
  let tools: any[] | undefined = undefined;
  let systemInstruction: string | undefined = undefined;
  let isImageGeneration = false;

  switch (mode) {
    case AppMode.SEARCH:
      activeModel = 'gemini-3-pro-preview'; // Pro model for better search handling
      tools = [{ googleSearch: {} }];
      break;
    case AppMode.STUDY:
      systemInstruction = "You are a helpful Socratic tutor. Guide the user to the answer by asking probing questions rather than just giving the answer directly. Break down complex topics into simple, digestible parts. Be encouraging and patient.";
      break;
    case AppMode.IMAGE:
      // For image generation, we use a specific model and different call structure usually,
      // but let's see if we can use generateContent with the image model as per instructions.
      // Instructions say: "Generate images using 'gemini-2.5-flash-image' by default"
      activeModel = 'gemini-2.5-flash-image';
      isImageGeneration = true;
      break;
    default:
      // Keep selected model
      break;
  }

  // Handle Image Generation specifically
  if (isImageGeneration) {
    try {
      // Use generateContent for image generation (usually not streamed for images)
      const response = await client.models.generateContent({
        model: activeModel,
        contents: newMessageText, // Just the prompt for image gen
        // config for aspect ratio etc could go here
      });
      
      const generatedImages: string[] = [];
      let textResponse = "";

      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            generatedImages.push(part.inlineData.data);
          } else if (part.text) {
            textResponse += part.text;
          }
        }
      }
      
      // If no text, provide a default message
      if (!textResponse) textResponse = "Here is the generated image.";
      
      onChunk(textResponse, generatedImages);
      return textResponse;
    } catch (error) {
       console.error("Image generation error", error);
       throw error;
    }
  }

  // Standard Text/Chat Generation (Streaming)
  const historyForApi = formatHistory(history);

  const chat = client.chats.create({
    model: activeModel,
    history: historyForApi,
    config: {
      tools,
      systemInstruction
    }
  });

  // Prepare the message content.
  let messageParam: string | Array<any> = newMessageText;
  
  if (attachments.length > 0) {
    messageParam = [
      ...attachments.map(att => {
        if (att.type === 'image' || att.type === 'pdf') {
          return {
            inlineData: {
              mimeType: att.mimeType,
              data: att.data
            }
          };
        } else {
           return {
             text: `[File Attachment: ${att.fileName}]\n${att.data}\n`
           };
        }
      }),
      { text: newMessageText }
    ];
  }

  try {
    const resultStream = await chat.sendMessageStream({ message: messageParam });
    
    let fullText = '';
    for await (const chunk of resultStream) {
      const c = chunk as GenerateContentResponse;
      if (c.text) {
        fullText += c.text;
        onChunk(fullText);
      }
      // Check for Grounding (Search) Metadata chunks if needed, usually embedded in text or metadata
    }
    return fullText;
  } catch (error) {
    console.error("Error in streamResponse:", error);
    throw error;
  }
};

export const generateTitle = async (firstMessage: string): Promise<string> => {
  try {
    const client = getClient();
    const response = await client.models.generateContent({
      model: ModelType.FLASH, 
      contents: `Summarize this message into a short, concise title (max 4-5 words). No quotes. Message: "${firstMessage}"`,
    });
    return response.text?.trim() || "New Chat";
  } catch (e) {
    return "New Chat";
  }
};