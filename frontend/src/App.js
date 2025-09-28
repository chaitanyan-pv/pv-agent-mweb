import React, { useState, useRef, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import axios from "axios";
import { Send, Mic, Settings, ArrowLeft, Save, Eye, EyeOff, Minimize2, Maximize2 } from "lucide-react";
import ReactMarkdown from "react-markdown";

const SplashScreen = ({ onComplete }) => {
  const [animationStage, setAnimationStage] = useState(0);

  useEffect(() => {
    const timer1 = setTimeout(() => setAnimationStage(1), 500);   // Logo appears
    const timer2 = setTimeout(() => setAnimationStage(2), 1200);  // Title appears
    const timer3 = setTimeout(() => setAnimationStage(3), 1800);  // Punchline appears
    const timer4 = setTimeout(() => setAnimationStage(4), 4500);  // Fade out (1.5s later)
    const timer5 = setTimeout(() => onComplete(), 5800);          // Complete (slower fade)

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
    };
  }, [onComplete]);

  return (
    <div className={`splash-screen ${animationStage >= 4 ? 'fade-out' : ''}`}>
      <div className="splash-content">
        {/* Logo */}
        <div className={`splash-logo ${animationStage >= 1 ? 'animate-in' : ''}`}>
          <img 
            src="https://customer-assets.emergentagent.com/job_chatdelay/artifacts/s28est3f_planview-logo-removebg-preview.png" 
            alt="Planview Logo" 
            className="splash-logo-image"
          />
        </div>

        {/* Title */}
        <div className={`splash-title ${animationStage >= 2 ? 'animate-in' : ''}`}>
          <h1>PV Agent</h1>
        </div>

        {/* Punchline */}
        <div className={`splash-punchline ${animationStage >= 3 ? 'animate-in' : ''}`}>
          <p>An Agentic Mobile App for Planview</p>
        </div>

        {/* Loading Animation */}
        <div className={`splash-loader ${animationStage >= 1 ? 'animate-in' : ''}`}>
          <div className="loading-dots">
            <div className="dot"></div>
            <div className="dot"></div>
            <div className="dot"></div>
          </div>
        </div>
      </div>

      {/* Background Animation */}
      <div className="splash-bg-animation">
        <div className="floating-circle circle-1"></div>
        <div className="floating-circle circle-2"></div>
        <div className="floating-circle circle-3"></div>
      </div>
    </div>
  );
};

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ChatInterface = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPersona, setSelectedPersona] = useState("PM");
  const [selectedProduct, setSelectedProduct] = useState("AdaptiveWork");
  const [isRecording, setIsRecording] = useState(false);
  const [speechRecognition, setSpeechRecognition] = useState(null);
  const [micPermissionAsked, setMicPermissionAsked] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isInitializingSession, setIsInitializingSession] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const getPersonaDisplayName = (persona) => {
    const personaMap = {
      'PM': 'Project Manager',
      'EM': 'Engineering Manager', 
      'ProM': 'Product Manager',
      'AM': 'Admin Manager',
      'TM': 'Team Member'
    };
    return personaMap[persona] || persona;
  };

  const toggleFullscreen = () => {
    if (isFullscreen) {
      // Exit fullscreen
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    } else {
      // Enter fullscreen
      const element = document.documentElement;
      if (element.requestFullscreen) {
        element.requestFullscreen();
      } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
      } else if (element.mozRequestFullScreen) {
        element.mozRequestFullScreen();
      } else if (element.msRequestFullscreen) {
        element.msRequestFullscreen();
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Monitor fullscreen state
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement || 
                     !!document.webkitFullscreenElement || 
                     !!document.mozFullScreenElement || 
                     !!document.msFullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  // Initialize session when product changes
  useEffect(() => {
    initializeChatSession();
  }, [selectedProduct]);

  const initializeChatSession = async () => {
    setIsInitializingSession(true);
    
    try {
      // Get PTS tokens from localStorage
      const savedTokens = localStorage.getItem('pv-agent-tokens');
      if (!savedTokens) {
        console.error('No PTS tokens found. Please configure tokens in settings.');
        setIsInitializingSession(false);
        return;
      }

      const tokens = JSON.parse(savedTokens);
      const ptsToken = tokens[selectedProduct];

      if (!ptsToken) {
        console.error(`No PTS token found for product: ${selectedProduct}`);
        setIsInitializingSession(false);
        return;
      }

      // Initialize chat session with Planview API
      const response = await axios.post(`${API}/initialize-session`, {
        product: selectedProduct,
        ptsToken: ptsToken
      });

      if (response.data.success) {
        setCurrentSessionId(response.data.sessionId);
        console.log(`Session initialized for ${selectedProduct}:`, response.data.sessionId);
      } else {
        console.error('Failed to initialize session:', response.data.error);
      }
    } catch (error) {
      console.error('Error initializing session:', error);
    } finally {
      setIsInitializingSession(false);
    }
  };

  // Initialize speech recognition
  useEffect(() => {
    console.log("Initializing speech recognition...");
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      
      recognition.onstart = () => {
        console.log("Recording started");
        setIsRecording(true);
      };
      
      recognition.onresult = (event) => {
        console.log("Speech recognized:", event.results[0][0].transcript);
        const transcript = event.results[0][0].transcript;
        setInputMessage(prev => prev + (prev ? ' ' : '') + transcript);
        setIsRecording(false);
      };
      
      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
        
        // Handle different error types gracefully
        if (event.error === 'not-allowed') {
          console.log('Microphone access denied. User needs to allow microphone access.');
          // Show user-friendly guidance
          setInputMessage('🎤 To use voice input: Click the 🔒 lock icon in your browser address bar → Allow microphone access → Try again');
        } else if (event.error === 'no-speech') {
          console.log('No speech detected');
          // Don't show error for no speech, just end recording
        } else if (event.error === 'audio-capture') {
          setInputMessage('🎤 Microphone not available. Please check if another app is using your microphone.');
        } else {
          console.error('Speech recognition error:', event.error);
          setInputMessage('🎤 Voice input temporarily unavailable. You can still type your message.');
        }
      };
      
      recognition.onend = () => {
        console.log("Recording ended");
        setIsRecording(false);
      };
      
      console.log("Speech recognition initialized successfully");
      setSpeechRecognition(recognition);
    } else {
      console.log("Speech recognition not supported");
    }
  }, []);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    // Check if session is ready
    if (!currentSessionId || isInitializingSession) {
      const errorMessage = {
        id: Date.now() + 1,
        text: "Please wait for session to initialize before sending messages.",
        sender: "bot",
        timestamp: new Date(),
        success: false,
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
      return;
    }

    const userMessage = {
      id: Date.now(),
      text: inputMessage,
      sender: "user",
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    try {
      // Get PTS token for the selected product
      const savedTokens = localStorage.getItem('pv-agent-tokens');
      const tokens = savedTokens ? JSON.parse(savedTokens) : {};
      const ptsToken = tokens[selectedProduct];

      if (!ptsToken) {
        throw new Error(`No PTS token configured for ${selectedProduct}. Please configure in settings.`);
      }

      if (!currentSessionId) {
        throw new Error('No active session. Please wait for session initialization.');
      }

      const response = await axios.post(`${API}/ask`, {
        message: inputMessage,
        persona: selectedPersona,
        product: selectedProduct,
        sessionId: currentSessionId,
        ptsToken: ptsToken
      });

      // Parse the response - the API returns a string representation of an object
      let botResponseText = response.data.response;
      try {
        // The response is a string that looks like "{'content': '...', 'meeting': {...}}"
        // We need to extract just the content part
        if (typeof botResponseText === 'string' && botResponseText.includes("'content':")) {
          // Use regex to extract the content value
          const contentMatch = botResponseText.match(/'content':\s*"([^"]+)"/);
          if (contentMatch && contentMatch[1]) {
            botResponseText = contentMatch[1].replace(/\\n/g, '\n');
          }
        }
      } catch (e) {
        // If parsing fails, use the original response
        console.log("Could not parse bot response:", e);
      }

      const botMessage = {
        id: Date.now() + 1,
        text: botResponseText,
        sender: "bot",
        timestamp: new Date(),
        success: response.data.success
      };

      setMessages(prev => [...prev, botMessage]);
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

  const toggleVoiceRecording = () => {
    console.log("toggleVoiceRecording called! Current state - Recording:", isRecording, "SpeechRecognition:", !!speechRecognition);
    
    if (!speechRecognition) {
      console.log("Speech recognition not available");
      setInputMessage('🎤 Voice input requires Chrome, Safari, or Edge browser');
      return;
    }

    try {
      if (isRecording) {
        console.log("Attempting to stop recording");
        speechRecognition.stop();
      } else {
        console.log("Attempting to start recording");
        
        // Clear any previous error messages
        if (inputMessage.includes('🎤')) {
          setInputMessage('');
        }
        
        setMicPermissionAsked(true);
        speechRecognition.start();
      }
    } catch (error) {
      console.error("Error with speech recognition:", error);
      if (error.name === 'InvalidStateError') {
        setInputMessage('🎤 Voice recording already in progress. Please wait and try again.');
      } else {
        setInputMessage(`🎤 Voice input error: ${error.message}`);
      }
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
          <div className="planview-logo">
            <img 
              src="https://customer-assets.emergentagent.com/job_chatdelay/artifacts/70nfv5j3_OIP-removebg-preview.png" 
              alt="Planview Logo" 
              className="logo-image"
            />
          </div>
          <h1 className="app-title">PV Agent</h1>
          <div className="header-actions">
            <button
              onClick={toggleFullscreen}
              className="fullscreen-button"
              data-testid="fullscreen-button"
              title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            >
              {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
            </button>
            <button
              onClick={() => navigate('/settings')}
              className="settings-button"
              data-testid="settings-button"
              title="Settings"
            >
              <Settings size={20} />
            </button>
            <button
              onClick={() => {
                localStorage.removeItem('pv-agent-user');
                localStorage.removeItem('pv-agent-tokens');
                navigate('/login');
                window.location.reload();
              }}
              className="logout-button"
              data-testid="logout-button"
              title="Logout"
            >
              <ArrowLeft size={20} />
            </button>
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
            <option value="PM">Project Manager</option>
            <option value="EM">Engineering Manager</option>
            <option value="ProM">Product Manager</option>
            <option value="AM">Admin Manager</option>
            <option value="TM">Team Member</option>
          </select>
        </div>
        <div className="dropdown-container">
          <select 
            className="dropdown" 
            value={selectedProduct} 
            onChange={(e) => setSelectedProduct(e.target.value)}
            data-testid="product-dropdown"
            disabled={isInitializingSession}
          >
            <option value="AdaptiveWork">AdaptiveWork</option>
            <option value="ProjectPlace">ProjectPlace</option>
            <option value="PPM Pro">PPM Pro</option>
            <option value="AgilePlace">AgilePlace</option>
            <option value="Portfolios">Portfolios</option>
          </select>
        </div>
      </div>

      {/* Session Status */}
      {(isInitializingSession || !currentSessionId) && (
        <div className="session-status">
          {isInitializingSession ? (
            <div className="session-initializing">
              <div className="session-spinner"></div>
              <span>Initializing session for {selectedProduct}...</span>
            </div>
          ) : (
            <div className="session-error">
              <span>⚠️ Please configure PTS token for {selectedProduct} in settings</span>
            </div>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div className="messages-container">
        {messages.length === 0 && (
          <div className="welcome-message">
            <div className="chat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21 15C21 15.5304 20.7893 16.0391 20.4142 16.4142C20.0391 16.7893 19.5304 17 19 17H7L3 21V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H19C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5V15Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            {isInitializingSession ? (
              <p>Initializing session for {selectedProduct}...</p>
            ) : currentSessionId ? (
              <p>Start a conversation with PV Agent for {selectedProduct} as {getPersonaDisplayName(selectedPersona)}</p>
            ) : (
              <p>Please configure PTS tokens in settings to begin</p>
            )}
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
              <div className="message-text">
                {message.sender === 'bot' ? (
                  <ReactMarkdown 
                    components={{
                      // Custom styling for markdown elements
                      p: ({children}) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({children}) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                      ol: ({children}) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                      li: ({children}) => <li className="ml-2">{children}</li>,
                      strong: ({children}) => <strong className="font-semibold">{children}</strong>,
                      em: ({children}) => <em className="italic">{children}</em>,
                      code: ({inline, children}) => 
                        inline ? (
                          <code className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">{children}</code>
                        ) : (
                          <pre className="bg-gray-100 p-2 rounded my-2 overflow-x-auto">
                            <code className="text-sm font-mono">{children}</code>
                          </pre>
                        ),
                      blockquote: ({children}) => (
                        <blockquote className="border-l-4 border-gray-300 pl-4 italic my-2">{children}</blockquote>
                      ),
                      h1: ({children}) => <h1 className="text-lg font-bold mb-2">{children}</h1>,
                      h2: ({children}) => <h2 className="text-base font-bold mb-2">{children}</h2>,
                      h3: ({children}) => <h3 className="text-sm font-bold mb-1">{children}</h3>
                    }}
                  >
                    {message.text}
                  </ReactMarkdown>
                ) : (
                  <p>{message.text}</p>
                )}
              </div>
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
              <p className="typing-text">PV Agent is working...</p>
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
            placeholder={isRecording ? "🎤 Listening... Speak now" : "Type your question..."}
            value={inputMessage}
            onChange={(e) => {
              setInputMessage(e.target.value);
              // Clear error state when user starts typing
              if (micPermissionAsked && e.target.value && !e.target.value.includes('🎤')) {
                setMicPermissionAsked(false);
              }
            }}
            onKeyPress={handleKeyPress}
            className={`message-input ${isRecording ? 'recording' : ''}`}
            disabled={isLoading}
            data-testid="message-input"
          />
          <div className="input-buttons">
            <Button
              onClick={sendMessage}
              disabled={!inputMessage.trim() || isLoading}
              className="send-button"
              data-testid="send-button"
            >
              <Send size={20} />
            </Button>
            <button
              type="button"
              onClick={toggleVoiceRecording}
              className={`mic-button ${isRecording ? 'recording' : ''}`}
              data-testid="mic-button"
              disabled={isLoading}
              title={isRecording ? "Click to stop recording" : micPermissionAsked ? "Click to start voice input" : "Click to enable voice input (microphone permission required)"}
            >
              <Mic size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const LoginPage = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Simulate loading delay
    setTimeout(() => {
      if (username === 'chaitanya.n' && password === 'vote-for-pv-agent') {
        // Store user session in localStorage
        localStorage.setItem('pv-agent-user', JSON.stringify({
          username: username,
          loginTime: new Date().toISOString(),
          sessionId: Date.now().toString()
        }));
        
        // Navigate to chat interface
        navigate('/chat');
        // Trigger auth state update
        window.dispatchEvent(new Event('auth-changed'));
      } else {
        setError('Invalid username or password. Please try again.');
      }
      setIsLoading(false);
    }, 1500);
  };

  return (
    <div className="login-container">
      {/* Background Image */}
      <div className="login-background">
        <img 
          src="https://customer-assets.emergentagent.com/job_chatdelay/artifacts/gr76s1yx_login_bg.f3cf5fde816c9801af54.jpg"
          alt="Login Background"
          className="login-bg-image"
        />
        <div className="login-overlay"></div>
      </div>

      {/* Login Content */}
      <div className="login-content">
        <div className="login-card">
          {/* Logo */}
          <div className="login-logo">
            <img 
              src="https://customer-assets.emergentagent.com/job_chatdelay/artifacts/s28est3f_planview-logo-removebg-preview.png"
              alt="Planview Logo"
              className="login-logo-image"
            />
          </div>

          {/* Welcome Text */}
          <div className="login-header">
            <h1 className="login-title">Welcome to PV Agent</h1>
            <p className="login-subtitle">Sign in to continue to your agentic assistant</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="login-form">
            {error && (
              <div className="login-error" data-testid="login-error">
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="username" className="form-label">Username</label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="login-input"
                placeholder="Enter your username"
                required
                data-testid="username-input"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">Password</label>
              <div className="password-input-container">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="login-input password-input"
                  placeholder="Enter your password"
                  required
                  data-testid="password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="password-toggle"
                  data-testid="password-toggle"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading || !username || !password}
              className="login-button"
              data-testid="login-button"
            >
              {isLoading ? (
                <>
                  <div className="login-spinner"></div>
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          {/* Footer */}
          <div className="login-footer">
            <p className="login-help">
              Need help? Contact your system administrator
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingsPage = () => {
  const navigate = useNavigate();
  const [tokens, setTokens] = useState({
    AdaptiveWork: '',
    ProjectPlace: '',
    'PPM Pro': '',
    AgilePlace: '',
    Portfolios: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  // Load tokens from localStorage on component mount
  useEffect(() => {
    const savedTokens = localStorage.getItem('pv-agent-tokens');
    if (savedTokens) {
      try {
        const parsedTokens = JSON.parse(savedTokens);
        setTokens(prev => ({ ...prev, ...parsedTokens }));
      } catch (error) {
        console.error('Error loading saved tokens:', error);
      }
    }
  }, []);

  const handleTokenChange = (product, value) => {
    setTokens(prev => ({
      ...prev,
      [product]: value
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Save tokens to localStorage
      localStorage.setItem('pv-agent-tokens', JSON.stringify(tokens));
      
      // Show success feedback
      setTimeout(() => {
        setIsSaving(false);
        // Could add a toast notification here
        console.log('Tokens saved successfully');
      }, 1000);
    } catch (error) {
      console.error('Error saving tokens:', error);
      setIsSaving(false);
    }
  };

  const products = [
    { key: 'AdaptiveWork', label: 'AdaptiveWork' },
    { key: 'ProjectPlace', label: 'ProjectPlace' },
    { key: 'PPM Pro', label: 'PPM Pro' },
    { key: 'AgilePlace', label: 'AgilePlace' },
    { key: 'Portfolios', label: 'Portfolios' }
  ];

  return (
    <div className="settings-container">
      {/* Header */}
      <div className="settings-header">
        <div className="settings-header-content">
          <div className="header-left">
            <button
              onClick={() => navigate('/chat')}
              className="back-button"
              data-testid="back-button"
              title="Back to Chat"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="settings-title">Settings</h1>
          </div>
          <div className="planview-logo">
            <img 
              src="https://customer-assets.emergentagent.com/job_chatdelay/artifacts/70nfv5j3_OIP-removebg-preview.png" 
              alt="Planview Logo" 
              className="logo-image"
            />
          </div>
        </div>
      </div>

      {/* Settings Content */}
      <div className="settings-content">
        <div className="settings-section">
          <h2 className="section-title">PTS Token Configuration</h2>
          <p className="section-description">
            Configure your PTS (Planview Token Service) tokens for each product to enable personalized responses.
          </p>
          
          <div className="token-form">
            {products.map((product) => (
              <div key={product.key} className="token-field">
                <label className="token-label" htmlFor={`token-${product.key}`}>
                  {product.label} PTS Token
                </label>
                <Input
                  id={`token-${product.key}`}
                  type="password"
                  placeholder={`Enter ${product.label} PTS token...`}
                  value={tokens[product.key]}
                  onChange={(e) => handleTokenChange(product.key, e.target.value)}
                  className="token-input"
                  data-testid={`token-input-${product.key}`}
                />
              </div>
            ))}
          </div>

          <div className="settings-actions">
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="save-button"
              data-testid="save-tokens-button"
            >
              {isSaving ? (
                <>
                  <div className="saving-spinner"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save Tokens
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false);

  const checkAuthentication = () => {
    const user = localStorage.getItem('pv-agent-user');
    setIsAuthenticated(!!user);
    return !!user;
  };

  useEffect(() => {
    // Check if user is already logged in
    checkAuthentication();
    
    // Listen for authentication changes
    const handleAuthChange = () => {
      checkAuthentication();
    };
    
    window.addEventListener('auth-changed', handleAuthChange);
    
    // Add fullscreen fallback on first user interaction
    const handleFirstInteraction = () => {
      if (!document.fullscreenElement && 
          !document.webkitFullscreenElement && 
          !document.mozFullScreenElement && 
          !document.msFullscreenElement) {
        requestFullscreen();
      }
      // Remove listener after first interaction
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('touchstart', handleFirstInteraction);
    };
    
    document.addEventListener('click', handleFirstInteraction);
    document.addEventListener('touchstart', handleFirstInteraction);
    
    return () => {
      window.removeEventListener('auth-changed', handleAuthChange);
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('touchstart', handleFirstInteraction);
    };
  }, []);

  const handleSplashComplete = () => {
    setShowSplash(false);
    // Show fullscreen prompt after a short delay
    setTimeout(() => {
      setShowFullscreenPrompt(true);
      // Auto-hide prompt after 5 seconds
      setTimeout(() => setShowFullscreenPrompt(false), 5000);
      requestFullscreen();
    }, 1000);
  };

  const requestFullscreen = async () => {
    try {
      const element = document.documentElement;
      
      // Check if fullscreen is supported
      if (!element.requestFullscreen && 
          !element.webkitRequestFullscreen && 
          !element.mozRequestFullScreen && 
          !element.msRequestFullscreen) {
        console.log('Fullscreen API not supported');
        return;
      }

      // Request fullscreen with user activation check
      if (element.requestFullscreen) {
        await element.requestFullscreen().catch(err => {
          console.log('Fullscreen request denied or failed:', err.message);
        });
      } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
      } else if (element.mozRequestFullScreen) {
        element.mozRequestFullScreen();
      } else if (element.msRequestFullscreen) {
        element.msRequestFullscreen();
      }
    } catch (error) {
      console.log('Fullscreen request failed:', error.message);
    }
  };

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={!isAuthenticated ? <LoginPage /> : <ChatInterface />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/chat" element={isAuthenticated ? <ChatInterface /> : <LoginPage />} />
          <Route path="/settings" element={isAuthenticated ? <SettingsPage /> : <LoginPage />} />
        </Routes>
      </BrowserRouter>

      {/* Fullscreen Prompt */}
      {showFullscreenPrompt && (
        <div className="fullscreen-prompt">
          <div className="fullscreen-prompt-content">
            <Maximize2 size={20} />
            <span>App is now in fullscreen mode</span>
            <button 
              onClick={() => setShowFullscreenPrompt(false)}
              className="fullscreen-prompt-close"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
