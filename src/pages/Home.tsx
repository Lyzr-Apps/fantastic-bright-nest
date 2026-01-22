import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import {
  Search,
  FileText,
  Upload,
  Trash2,
  Send,
  Loader2,
  ChevronRight,
  ChevronDown,
  Database,
  Brain,
  MessageSquare,
  X,
  RefreshCw,
  File
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'

// TypeScript interfaces based on ACTUAL test response
interface Source {
  document_name: string
  page_number: number
  excerpt: string
}

interface AgentResult {
  answer: string
  sources: Source[]
  confidence: number
  context_maintained: boolean
  follow_up_suggestions: string[]
}

interface AgentResponse {
  status: 'success' | 'error'
  result: AgentResult
  metadata: {
    agent_name: string
    timestamp: string
    documents_searched: number
    chunks_retrieved: number
  }
}

interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  timestamp: Date
  response?: AgentResponse
}

// Agent and RAG IDs from workflow.json
const AGENT_ID = '6971ffcc1d92f5e2dd22cf8b'
const RAG_ID = '6971ffb7b562a35a07038837'

// Citation Badge Component
function CitationBadge({ index, source, onClick }: { index: number; source: Source; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center justify-center w-6 h-6 text-xs font-medium text-white bg-blue-600 rounded-full hover:bg-blue-700 transition-colors ml-1"
      title={`Source: ${source.document_name}`}
    >
      {index}
    </button>
  )
}

// Citation Panel Component
function CitationPanel({ sources, expandedCitation, onToggle }: {
  sources: Source[];
  expandedCitation: number | null;
  onToggle: (index: number) => void
}) {
  if (sources.length === 0) return null

  return (
    <div className="mt-4 space-y-2">
      <div className="text-sm font-medium text-gray-300 flex items-center gap-2">
        <FileText className="w-4 h-4" />
        Sources ({sources.length})
      </div>
      {sources.map((source, index) => (
        <div key={index} className="border border-gray-700 rounded-lg overflow-hidden">
          <button
            onClick={() => onToggle(index)}
            className="w-full flex items-center justify-between p-3 bg-gray-800 hover:bg-gray-750 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-blue-600 text-white border-blue-500">
                {index + 1}
              </Badge>
              <span className="text-sm text-gray-200">{source.document_name}</span>
              <span className="text-xs text-gray-400">Page {source.page_number}</span>
            </div>
            {expandedCitation === index ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </button>
          {expandedCitation === index && (
            <div className="p-3 bg-gray-900 border-t border-gray-700">
              <p className="text-sm text-gray-300 italic">{source.excerpt}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// Confidence Indicator Component
function ConfidenceIndicator({ confidence }: { confidence: number }) {
  const percentage = Math.round(confidence * 100)
  const color = confidence >= 0.7 ? 'bg-green-500' : confidence >= 0.4 ? 'bg-yellow-500' : 'bg-red-500'

  return (
    <div className="flex items-center gap-2 text-xs text-gray-400">
      <span>Confidence:</span>
      <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
        <div className={cn('h-full transition-all', color)} style={{ width: `${percentage}%` }} />
      </div>
      <span>{percentage}%</span>
    </div>
  )
}

// Follow-up Suggestion Chips Component
function FollowUpChips({ suggestions, onSelect }: {
  suggestions: string[];
  onSelect: (suggestion: string) => void
}) {
  if (suggestions.length === 0) return null

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <div className="text-xs text-gray-400 w-full mb-1">Suggested follow-ups:</div>
      {suggestions.map((suggestion, index) => (
        <button
          key={index}
          onClick={() => onSelect(suggestion)}
          className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-full border border-gray-600 transition-colors"
        >
          {suggestion}
        </button>
      ))}
    </div>
  )
}

// Message Bubble Component
function MessageBubble({ message, onFollowUp }: {
  message: Message;
  onFollowUp: (suggestion: string) => void
}) {
  const [expandedCitation, setExpandedCitation] = useState<number | null>(null)
  const isUser = message.type === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[70%] bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-3">
          <p className="text-sm">{message.content}</p>
        </div>
      </div>
    )
  }

  // Assistant message
  const response = message.response
  if (!response) return null

  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[80%]">
        <Card className="bg-gray-800 border-gray-700">
          <CardContent className="pt-4">
            {/* Answer text with inline citations */}
            <div className="text-gray-200 text-sm leading-relaxed mb-3">
              {response.result.answer}
              {response.result.sources.map((source, index) => (
                <CitationBadge
                  key={index}
                  index={index + 1}
                  source={source}
                  onClick={() => setExpandedCitation(expandedCitation === index ? null : index)}
                />
              ))}
            </div>

            {/* Confidence Indicator */}
            <ConfidenceIndicator confidence={response.result.confidence} />

            {/* Citation Panel */}
            <CitationPanel
              sources={response.result.sources}
              expandedCitation={expandedCitation}
              onToggle={(index) => setExpandedCitation(expandedCitation === index ? null : index)}
            />

            {/* Follow-up Suggestions */}
            <FollowUpChips
              suggestions={response.result.follow_up_suggestions}
              onSelect={onFollowUp}
            />

            {/* Metadata Footer */}
            <div className="mt-4 pt-3 border-t border-gray-700 flex items-center gap-4 text-xs text-gray-500">
              <div className="flex items-center gap-1">
                <Database className="w-3 h-3" />
                {response.metadata.documents_searched} docs searched
              </div>
              <div className="flex items-center gap-1">
                <Brain className="w-3 h-3" />
                {response.metadata.chunks_retrieved} chunks retrieved
              </div>
              <div className="flex-1 text-right">
                {new Date(response.metadata.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Empty State Component
function EmptyState({ onUploadClick }: { onUploadClick: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-4">
      <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-4">
        <FileText className="w-10 h-10 text-gray-600" />
      </div>
      <h2 className="text-2xl font-semibold text-gray-300 mb-2">
        No documents uploaded yet
      </h2>
      <p className="text-gray-500 mb-6 max-w-md">
        Upload PDF documents to get started. Once uploaded, you can ask questions and get AI-powered answers with citations.
      </p>
      <Button onClick={onUploadClick} className="bg-blue-600 hover:bg-blue-700">
        <Upload className="w-4 h-4 mr-2" />
        Upload Documents
      </Button>
    </div>
  )
}

// Loading Skeleton Component
function LoadingSkeleton() {
  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[80%] w-full">
        <Card className="bg-gray-800 border-gray-700">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <div className="h-4 bg-gray-700 rounded animate-pulse w-3/4" />
              <div className="h-4 bg-gray-700 rounded animate-pulse w-full" />
              <div className="h-4 bg-gray-700 rounded animate-pulse w-5/6" />
              <div className="flex items-center gap-2 mt-4">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                <span className="text-sm text-gray-400">Searching knowledge base...</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Main Component
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [documentCount, setDocumentCount] = useState(0)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [messages])

  const handleSearch = async () => {
    if (!input.trim() || loading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: input.trim(),
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const result = await callAIAgent(userMessage.content, AGENT_ID)

      if (result.success && result.response) {
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: result.response.result?.answer || 'No response',
          timestamp: new Date(),
          response: result.response as AgentResponse
        }
        setMessages(prev => [...prev, assistantMessage])
      } else {
        // Error handling
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: result.error || 'Failed to get response',
          timestamp: new Date(),
          response: {
            status: 'error',
            result: {
              answer: result.error || 'An error occurred while searching',
              sources: [],
              confidence: 0,
              context_maintained: false,
              follow_up_suggestions: []
            },
            metadata: {
              agent_name: 'Knowledge Search Agent',
              timestamp: new Date().toISOString(),
              documents_searched: 0,
              chunks_retrieved: 0
            }
          }
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      console.error('Search error:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: 'Network error occurred',
        timestamp: new Date(),
        response: {
          status: 'error',
          result: {
            answer: 'A network error occurred. Please try again.',
            sources: [],
            confidence: 0,
            context_maintained: false,
            follow_up_suggestions: ['Check your internet connection', 'Try again in a moment']
          },
          metadata: {
            agent_name: 'Knowledge Search Agent',
            timestamp: new Date().toISOString(),
            documents_searched: 0,
            chunks_retrieved: 0
          }
        }
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleFollowUp = (suggestion: string) => {
    setInput(suggestion)
    inputRef.current?.focus()
  }

  const handleClearChat = () => {
    setMessages([])
    setInput('')
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSearch()
    }
  }

  return (
    <div className="h-screen bg-slate-950 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-slate-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Knowledge Search</h1>
            <p className="text-xs text-gray-400">AI-powered document assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="bg-gray-800 text-gray-300 border-gray-700">
            <Database className="w-3 h-3 mr-1" />
            {documentCount} documents
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
          >
            <FileText className="w-4 h-4 mr-2" />
            {sidebarOpen ? 'Hide' : 'Show'} Documents
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Messages Area */}
          <ScrollArea className="flex-1 px-6 py-4" ref={scrollAreaRef}>
            {messages.length === 0 && !loading ? (
              <EmptyState onUploadClick={() => setSidebarOpen(true)} />
            ) : (
              <div className="max-w-4xl mx-auto">
                {messages.map(message => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    onFollowUp={handleFollowUp}
                  />
                ))}
                {loading && <LoadingSkeleton />}
              </div>
            )}
          </ScrollArea>

          {/* Input Area */}
          <div className="border-t border-gray-800 bg-slate-900 px-6 py-4">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center gap-3 mb-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearChat}
                  disabled={messages.length === 0}
                  className="bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  New Conversation
                </Button>
                <div className="text-xs text-gray-500">
                  {messages.filter(m => m.type === 'user').length} messages in this conversation
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask anything about your documents..."
                    disabled={loading}
                    className="h-12 bg-gray-800 border-gray-700 text-white placeholder-gray-500 pr-10"
                  />
                  {input && (
                    <button
                      onClick={() => setInput('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <Button
                  onClick={handleSearch}
                  disabled={!input.trim() || loading}
                  className="h-12 px-6 bg-blue-600 hover:bg-blue-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Searching...
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4 mr-2" />
                      Search
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Document Management Sidebar */}
        {sidebarOpen && (
          <div className="w-96 bg-slate-900 border-l border-gray-800 flex flex-col">
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Documents
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4">
              <KnowledgeBaseUpload
                ragId={RAG_ID}
                onUploadSuccess={(doc) => {
                  setDocumentCount(prev => prev + 1)
                }}
                onDeleteSuccess={() => {
                  setDocumentCount(prev => Math.max(0, prev - 1))
                }}
              />
            </ScrollArea>

            <div className="p-4 border-t border-gray-800 bg-slate-950">
              <div className="text-xs text-gray-500 space-y-1">
                <div className="flex items-center justify-between">
                  <span>Total Documents:</span>
                  <span className="text-white font-medium">{documentCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Knowledge Base:</span>
                  <Badge variant="outline" className="text-xs bg-gray-800 border-gray-700">
                    Active
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
