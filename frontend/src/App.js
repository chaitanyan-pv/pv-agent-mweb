import React, { useState, useRef, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import axios from "axios";
import { Send, Mic } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ChatInterface = () => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPersona, setSelectedPersona] = useState("pm");
  const [selectedProduct, setSelectedProduct] = useState("Product");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    console.log("Messages updated:", messages);
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    console.log("sendMessage called with:", inputMessage);
    if (!inputMessage.trim() || isLoading) {
      console.log("Message empty or loading, returning");
      return;
    }

    const userMessage = {
      id: Date.now(),
      text: inputMessage,
      sender: "user",
      timestamp: new Date()
    };

    console.log("Adding user message:", userMessage);
    setMessages(prev => {
      console.log("Previous messages:", prev);
      const newMessages = [...prev, userMessage];
      console.log("New messages after adding user:", newMessages);
      return newMessages;
    });
    setInputMessage("");
    setIsLoading(true);

    try {
      console.log("Sending API request to:", `${API}/ask`);
      const response = await axios.post(`${API}/ask`, {
        message: inputMessage,
        persona: selectedPersona,
        product: selectedProduct
      });

      console.log("API response:", response.data);

      // Parse the response if it's a JSON string
      let botResponseText = response.data.response;
      try {
        if (typeof botResponseText === 'string' && botResponseText.startsWith('{')) {
          const parsed = JSON.parse(botResponseText);
          botResponseText = parsed.content || botResponseText;
        }
      } catch (e) {
        // If parsing fails, use the original response
        console.log("Could not parse bot response as JSON:", e);
      }

      const botMessage = {
        id: Date.now() + 1,
        text: botResponseText,
        sender: "bot",
        timestamp: new Date(),
        success: response.data.success
      };

      console.log("Adding bot message:", botMessage);
      setMessages(prev => {
        const newMessages = [...prev, botMessage];
        console.log("New messages after adding bot:", newMessages);
        return newMessages;
      });
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMessage = {
        id: Date.now() + 1,
        text: "Sorry, something went wrong. Please try again later.",
        sender: "bot",
        timestamp: new Date(),
        success: false,
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (timestamp) => {
    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="chat-container">
      {/* Header */}
      <div className="chat-header">
        <div className="header-content">
          <div className="status-indicator">
            <span className="time">5:24</span>
          </div>
          <h1 className="app-title">PV Agent</h1>
          <div className="header-icons">
            <div className="signal-bars">
              <div className="bar"></div>
              <div className="bar"></div>
              <div className="bar"></div>
              <div className="bar"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Dropdown Section */}
      <div className="dropdown-section">
        <div className="dropdown-container">
          <select 
            className="dropdown" 
            value={selectedPersona} 
            onChange={(e) => setSelectedPersona(e.target.value)}
            data-testid="persona-dropdown"
          >
            <option value="pm">Project Manager</option>
            <option value="em">Engineering Manager</option>
            <option value="prom">Product Manager</option>
            <option value="am">Admin Manager</option>
            <option value="tm">Team Member</option>
          </select>
        </div>
        <div className="dropdown-container">
          <select 
            className="dropdown" 
            value={selectedProduct} 
            onChange={(e) => setSelectedProduct(e.target.value)}
            data-testid="product-dropdown"
          >
            <option value="Product">Product</option>
            <option value="Software">Software</option>
            <option value="Hardware">Hardware</option>
            <option value="Service">Service</option>
          </select>
        </div>
      </div>

      {/* Messages Area */}
      <div className="messages-container">
        {messages.length === 0 && (
          <div className="welcome-message">
            <div className="camera-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M23 7L16 12L23 17V7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <p>Start a conversation with PV Agent</p>
          </div>
        )}
        
        {messages.map((message) => (
          <div key={message.id} className={`message ${message.sender}`}>
            <div className="message-bubble">
              {message.isError && (
                <div className="error-indicator">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                    <line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" strokeWidth="2"/>
                    <line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" strokeWidth="2"/>
                  </svg>
                </div>
              )}
              <p className="message-text">{message.text}</p>
              <span className="message-time">{formatTime(message.timestamp)}</span>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="message bot">
            <div className="message-bubble typing">
              <div className="typing-indicator">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
              <p className="typing-text">PV Agent is typing...</p>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Section */}
      <div className="input-section">
        <div className="input-container">
          <Input
            ref={inputRef}
            type="text"
            placeholder="Type your question..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            className="message-input"
            disabled={isLoading}
            data-testid="message-input"
          />
          <div className="input-buttons">
            <button
              onClick={() => {
                console.log("Send button clicked!");
                console.log("Input message:", inputMessage);
                console.log("Is loading:", isLoading);
                sendMessage();
              }}
              className="send-button"
              data-testid="send-button"
            >
              <Send size={20} />
            </button>
            <Button
              className="mic-button"
              data-testid="mic-button"
            >
              <Mic size={20} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ChatInterface />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
