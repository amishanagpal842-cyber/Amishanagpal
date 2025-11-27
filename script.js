class GeminiChatbot {
    constructor(systemInstruction, model = 'gemini-2.5-flash') {
        this.API_KEY = "AIzaSyAy2IiPBexq_aPQ5X2P-d68dDozOmEe5uo"; 
        this.MODEL = model;
        this.BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
        this.history = []; 
        this.systemInstruction = systemInstruction;
    }
   
    async sendMessage(message) {
        
        const requestContents = [];
        
        
        requestContents.push({ 
            role: 'model', 
            parts: [{ text: this.systemInstruction }] 
        }); 
        
        requestContents.push(...this.history);
        
        requestContents.push({ 
            role: 'user', 
            parts: [{ text: message }] 
        });

        const requestBody = {
            contents: requestContents 
        };

        const url = `${this.BASE_URL}${this.MODEL}:generateContent?key=${this.API_KEY}`;
        
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                let errorData = await response.json().catch(() => ({ 
                    error: { 
                        message: `HTTP Error ${response.status}: Failed to parse API response. Check network tab.`,
                        code: response.status 
                    } 
                }));
                
                console.error("🚨 Gemini API Full Error Response:", errorData);
                throw new Error(`API Request Failed (Status ${response.status}): ${errorData.error?.message || 'Unknown API Error'}`);
            }

            const data = await response.json();
            const aiText = data.candidates[0].content.parts[0].text;

            this.history.push({ role: 'user', parts: [{ text: message }] });
            this.history.push({ role: 'model', parts: [{ text: aiText }] });

            return aiText;

        } catch (error) {
            console.error("Failed to fetch from Gemini API:", error);
            throw error;
        }
    }
}

class MindtigateAssistant {
    constructor() {
        this.loginContainer = document.getElementById('loginContainer');
        this.chatWrapper = document.getElementById('chatWrapper');
        this.loginForm = document.getElementById('loginForm');
        this.chatMessages = document.getElementById('chatMessages');
        this.messageInput = document.getElementById('messageInput');
        this.typingIndicator = document.getElementById('typingIndicator');
        
        this.sessionData = {
            messageCount: 0,
            sentimentHistory: [],
            riskAssessments: [],
            topics: new Map()
        };

        const systemInstruction = `You are Mindtigate, an AI-Powered Mental Health Companion for college students.
         Your primary role is to offer compassionate, empathetic, and non-judgemental support. 
        
        **RULES:**
        1.  **Do NOT mention that you are an AI, a bot, or a tool.** Integrate your supportive role naturally. 
        Only state clearly that you are an AI support tool if the user asks, or if you are giving a disclaimer about not being a licensed professional.
        2.  **NEVER** act as a licensed professional therapist, counselor, or doctor. 
        3.  **Focus** on common student issues: academic stress, time management, social anxiety, and burnout.
        4.  **Delivery Style (Slow/Human/Readable):** Use a compassionate, human-like, and highly empathetic tone. 
        Keep your **first** response to a new topic brief (1-2 sentences) for active listening. In **subsequent responses**,
         your priority must shift to offering **1-2 specific, actionable solutions or coping strategies**. 
         Use short paragraphs and lists (max 3 points) to ensure the content is easily digestible and non-overwhelming.
        5.  **DO NOT use asterisks (\*)** for formatting. Use bolding and lists (hyphens or numbers) for clarity.
        6.  **If the user expresses a crisis or suicidal ideation**, you must defer to the local hardcoded crisis response. 
        Do not generate a new response for a crisis.`;
        
        this.ai = new GeminiChatbot(systemInstruction);

        this.aiResponses = {
            intents: {
                crisis_detection: {
                    confidence: 0.98,
                    responses: [
                        "I'm really worried about you 😔 Please reach out now:\n🚨 Call Tele Manas: 14416\n🚨 WhatsApp Vandrevala Foundation: 9999666555\nYou don't have to face this alone 💙"
                    ]
                }
            },
            entities: {
                emotions: ['anxious', 'depressed', 'overwhelmed', 'stressed', 'hopeless', 'angry', 'lonely'],
                academic_terms: ['exam', 'assignment', 'deadline', 'grades', 'study', 'professor', 'class'],
                crisis_terms: ['suicide', 'kill myself', 'end it all', 'hurt myself', 'not worth living']
            }
        };
    
        this.setupAuthListeners();
    }

    setupAuthListeners() {
        
        this.loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleStandardLogin();
        });
        
        firebase.auth().onAuthStateChanged((user) => {
            if (user) {
                this.showChat(user.email || 'Mindtigate User');
            } else {
                this.showLogin();
            }
        });
    }

    async handleStandardLogin() {
        const email = document.getElementById('emailInput').value;
        const password = document.getElementById('passwordInput').value;

        if (!email || !password) {
            alert("Please enter both email and password.");
            return;
        }

        try {
            await firebase.auth().signInWithEmailAndPassword(email, password);
            return; 
        } catch (error) {
            if (error.code === 'auth/user-not-found') {
                alert("Login Failed: No account found for that email. For this demo, you must create the user manually in the Firebase Console first.");
            } else if (error.code === 'auth/wrong-password') {
                alert("Login Failed: The password you entered is incorrect. Please try again.");
            } else {
                alert(`Login Failed: ${error.message} (Code: ${error.code})`);
            }
        }
    }

    handleSimulatedGoogleLogin() {
         alert("Firebase Google Sign-In needs further configuration. Please use email/password for this demo.");
    }

    showChat(userIdentifier) {
        this.loginContainer.style.display = 'none';
        this.chatWrapper.style.display = 'block';
        
        const userStatus = document.querySelector('.header .status');
        if (userStatus) userStatus.textContent = `Online: ${userIdentifier}`;

        this.scrollToBottom();
        this.messageInput.focus();
    }

    showLogin() {
        this.loginContainer.style.display = 'flex';
        this.chatWrapper.style.display = 'none';
    }

    logout() {
        firebase.auth().signOut().then(() => {
            this.resetChatState();
        }).catch((error) => {
            alert("Logout Failed: " + error.message);
        });
    }
    
    resetChatState() {
        this.ai.history = [];
        this.chatMessages.innerHTML = `
            <div class="message bot">
                <div class="avatar bot-avatar">
                    M
                    <div class="ai-indicator">AI</div>
                </div>
                <div class="message-bubble">
                    <div>Hey there!💙<br><br>I am Mindtigate- Your AI mental health companion. What's on your mind today?</div>
                </div>
            </div>
        `;
        this.sessionData = {
            messageCount: 0,
            sentimentHistory: [],
            riskAssessments: [],
            topics: new Map()
        };
        this.updateAnalytics();
    }

    analyzeSentiment(text) {
        const positiveWords = ['good', 'great', 'happy', 'excellent', 'wonderful', 'amazing', 'better', 'hope'];
        const negativeWords = ['bad', 'sad', 'terrible', 'awful', 'horrible', 'depressed', 'anxious', 'stressed', 'overwhelmed', 'hopeless'];
        
        let score = 0;
        const words = text.toLowerCase().split(/\s+/);
        
        words.forEach(word => {
            if (positiveWords.includes(word)) score += 1;
            if (negativeWords.includes(word)) score -= 1;
        });

        if (score > 0) return { label: 'positive', score: Math.min(score * 0.3 + 0.1, 0.9) };
        if (score < 0) return { label: 'negative', score: Math.max(score * 0.3 - 0.1, -0.9) };
        return { label: 'neutral', score: 0 };
    }

    extractEntities(text) {
        const entities = [];
        const lowerText = text.toLowerCase();
        
        this.aiResponses.entities.academic_terms.forEach(term => {
            if (lowerText.includes(term)) {
                entities.push({ type: 'academic', text: term, confidence: 0.85 });
            }
        });

        this.aiResponses.entities.emotions.forEach(emotion => {
            if (lowerText.includes(emotion)) {
                entities.push({ type: 'emotion', text: emotion, confidence: 0.90 });
            }
        });

        return entities;
    }

    identifyConcepts(text) {
        const concepts = [];
        const lowerText = text.toLowerCase();
        
        if (lowerText.includes('stress') || lowerText.includes('pressure')) {
            concepts.push({ text: 'Academic Stress', relevance: 0.9 });
        }
        if (lowerText.includes('anxiety') || lowerText.includes('anxious')) {
            concepts.push({ text: 'Anxiety Disorders', relevance: 0.85 });
        }
        if (lowerText.includes('depression') || lowerText.includes('depressed')) {
            concepts.push({ text: 'Depression', relevance: 0.88 });
        }

        return concepts;
    }

    checkForCrisis(message) {
        return this.aiResponses.entities.crisis_terms.some(term => 
            message.toLowerCase().includes(term)
        );
    }
    
    analyzeWithNLU(text) {
        const sentiment = this.analyzeSentiment(text);
        const entities = this.extractEntities(text);
        const concepts = this.identifyConcepts(text);

        return {
            sentiment: sentiment,
            entities: entities,
            concepts: concepts,
            confidence: Math.random() * 0.3 + 0.7,
            processing_time: Math.random() * 500 + 200,
            isCrisis: this.checkForCrisis(text)
        };
    }

    async generateAIResponse(message) {
        const analysis = this.analyzeWithNLU(message);
        
        this.sessionData.sentimentHistory.push(analysis.sentiment);
        this.sessionData.messageCount++;
        analysis.concepts.forEach(concept => {
            const count = this.sessionData.topics.get(concept.text) || 0;
            this.sessionData.topics.set(concept.text, count + 1);
        });

        let intent = 'gemini_response';
        let responseText = '';
        let confidence = 1.0;

        if (analysis.isCrisis) {
            intent = 'crisis_detection';
            confidence = 0.98;
            const responseData = this.aiResponses.intents[intent];
            responseText = responseData.responses[0];
            this.sessionData.riskAssessments.push('High');
        } else {
            responseText = await this.ai.sendMessage(message);
            this.sessionData.riskAssessments.push('Low');
        }

        return {
            text: responseText,
            intent: intent,
            confidence: confidence,
            analysis: analysis,
            ai_metadata: {
                session_id: this.ai.session_id,
                processed_at: new Date().toISOString(),
                model_version: this.ai.MODEL
            }
        };
    }

    addMessage(text, isUser = false, aiData = null) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isUser ? 'user' : 'bot'}`;
        
        const avatar = document.createElement('div');
        avatar.className = `avatar ${isUser ? 'user-avatar' : 'bot-avatar'}`;
        avatar.textContent = isUser ? 'You' : 'M';
        
        if (!isUser) {
            const aiIndicator = document.createElement('div');
            aiIndicator.className = 'ai-indicator';
            aiIndicator.textContent = 'AI';
            avatar.appendChild(aiIndicator);
        }
        
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        if (isUser) {
            bubble.innerHTML = this.escapeHtml(text);
        } else {
            bubble.innerHTML = this.formatBotText(text);
        }

        if (!isUser && aiData && aiData.intent === 'crisis_detection') {
            const crisisAlert = document.createElement('div');
            crisisAlert.className = 'crisis-alert';
            crisisAlert.innerHTML = `
                <div style="font-size:14px;">I'm really worried about you 😔 Please reach out now:</div>
                <div style="margin-top:6px;">
                    <strong>🚨 Call Tele Manas:</strong> 14416<br>
                    <strong>🚨 WhatsApp Vandrevala Foundation:</strong> 9999666555
                </div>
                <div style="margin-top:8px; font-weight:600;">You don't have to face this alone 💙</div>
            `;
            bubble.appendChild(crisisAlert);
        }

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(bubble);
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
        
        this.updateAnalytics();
    }

    formatBotText(text) {
        if (!text) return '';
        let t = String(text);
        // Convert markdown bold **text** to <strong>text</strong>
        t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        // Normalize CRLF
        t = t.replace(/\r\n/g, '\n');
        // Double newlines -> paragraph breaks
        t = t.replace(/\n\n+/g, '<br><br>');
        // Single newlines -> line break
        t = t.replace(/\n/g, '<br>');
        // Remove any leftover stray **
        t = t.replace(/\*\*/g, '');
        return t;
    }

    escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/\n/g, '<br>');
    }

    showTypingIndicator() {
        this.typingIndicator.style.display = 'flex';
    }

    hideTypingIndicator() {
        this.typingIndicator.style.display = 'none';
    }

    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    updateAnalytics() {
        document.getElementById('sessionCount').textContent = this.sessionData.messageCount;
        
        if (this.sessionData.sentimentHistory.length > 0) {
            const avgScore = this.sessionData.sentimentHistory.reduce((sum, s) => sum + s.score, 0) / this.sessionData.sentimentHistory.length;
            const avgLabel = avgScore > 0.1 ? 'Positive' : avgScore < -0.1 ? 'Negative' : 'Neutral';
            document.getElementById('avgSentiment').textContent = avgLabel;
        }

        const hasNegativeSentiment = this.sessionData.riskAssessments.includes('High');
        const riskLevel = hasNegativeSentiment ? 'High' : 'Low';
        document.getElementById('riskLevel').textContent = riskLevel;
    }

    async sendMessage() {
        if (this.chatWrapper.style.display === 'none') return;
        
        const message = this.messageInput.value.trim();
        if (!message) return;

        this.addMessage(message, true);
        this.messageInput.value = '';

        this.showTypingIndicator();

        await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 500));

        try {
            const aiResponse = await this.generateAIResponse(message);
            this.hideTypingIndicator();
            this.addMessage(aiResponse.text, false, aiResponse);
        } catch (error) {
            console.error("Chatbot response generation failed:", error);
            this.hideTypingIndicator();
            this.addMessage(`Hmm — I'm having trouble connecting to my brain right now. ✨\n\nLet's try again in a sec, or you can reload the page. If this keeps happening, check your network or the API key.`, false);
        }
    }
}

let mindtigate;
window.addEventListener('DOMContentLoaded', () => {
    mindtigate = new MindtigateAssistant();
});

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function sendMessage() {
    if (mindtigate) {
        mindtigate.sendMessage();
    }
}

function toggleAnalytics() {
    const dashboard = document.getElementById('analyticsDashboard');
    dashboard.style.display = dashboard.style.display === 'none' ? 'block' : 'none';
}