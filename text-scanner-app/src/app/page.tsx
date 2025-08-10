"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Loader2, CheckCircle, AlertCircle, Info, Clock, Zap } from "lucide-react";
import TaggedTextEditor from "@/components/TaggedTextEditor";

interface AIDetection {
  id: string;
  type: 'meta_commentary' | 'role_disclaimer' | 'placeholder' | 'prompt_residue' | 'duplicated_headers' | 'citation_artifacts';
  severity: 'low' | 'medium' | 'high';
  start: number;
  end: number;
  originalText: string;
  message: string;
  actions: Array<{
    type: 'remove' | 'fix' | 'replace';
    label: string;
    replacement?: string;
  }>;
  explanation?: string;
}

interface AnalysisResponse {
  success: boolean;
  processingTimeMs: number;
  statistics: {
    totalWords: number;
    totalSentences: number;
    aiLikelihoodScore: number;
    detectionsFound: number;
  };
  taggedText: string;
  detections: AIDetection[];
}

export default function Home() {
  const [text, setText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    setTimeout(() => {
      if (text.trim() && !isAnalyzing) {
        analyzeText();
      }
    }, 500);
  };

  const analyzeText = async () => {
    if (!text.trim()) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Analysis failed');
      setAnalysisResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const stripTags = (tagged: string) => tagged.replace(/⟪AI:[^⟫]+⟫|⟪\/AI⟫/g, '');

  const applyAction = (detectionId: string, action: { type: 'remove' | 'fix' | 'replace'; label: string; replacement?: string }) => {
    if (!analysisResult) return;
    const detection = analysisResult.detections.find(d => d.id === detectionId);
    if (!detection) return;

    let currentText = analysisResult.taggedText;
    const tagPattern = new RegExp(`⟪AI:${detection.type}:${detection.severity}:[^:]+:${detection.id}⟫(.*?)⟪/AI⟫`, 'g');

    if (action.type === 'remove') {
      currentText = currentText.replace(tagPattern, '');
    } else if (action.type === 'replace' && action.replacement) {
      currentText = currentText.replace(tagPattern, action.replacement);
    } else if (action.type === 'fix') {
      currentText = currentText.replace(tagPattern, '$1');
    }

    const remaining = analysisResult.detections.filter(d => d.id !== detectionId);
    setAnalysisResult({
      ...analysisResult,
      taggedText: currentText,
      detections: remaining,
      statistics: { ...analysisResult.statistics, detectionsFound: remaining.length }
    });
    setText(stripTags(currentText));
  };

  const handleTextChange = (newPlainText: string) => {
    // Keep plain text in sync so user can rescan; don't clear highlights
    setText(newPlainText);
  };

  const handleDetectionTextModified = (detectionId: string) => {
    if (!analysisResult) return;
    const detection = analysisResult.detections.find(d => d.id === detectionId);
    if (!detection) return;

    const tagPattern = new RegExp(`⟪AI:${detection.type}:${detection.severity}:[^:]+:${detection.id}⟫(.*?)⟪/AI⟫`, 'g');
    const updatedTagged = analysisResult.taggedText.replace(tagPattern, '$1');
    const remaining = analysisResult.detections.filter(d => d.id !== detectionId);

    setAnalysisResult({
      ...analysisResult,
      taggedText: updatedTagged,
      detections: remaining,
      statistics: { ...analysisResult.statistics, detectionsFound: remaining.length }
    });
    setText(stripTags(updatedTagged));
  };

  const cleanText = () => {
    setText("");
    setAnalysisResult(null);
    setError(null);
  };

  const removeHighlights = () => {
    if (analysisResult) setText(stripTags(analysisResult.taggedText));
    setAnalysisResult(null);
    setError(null);
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high': return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'medium': return <Info className="h-4 w-4 text-yellow-500" />;
      case 'low': return <CheckCircle className="h-4 w-4 text-blue-500" />;
      default: return <Info className="h-4 w-4 text-gray-500" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'meta_commentary': return 'border-red-500';
      case 'role_disclaimer': return 'border-red-600';
      case 'placeholder': return 'border-yellow-500';
      case 'prompt_residue': return 'border-purple-500';
      case 'duplicated_headers': return 'border-orange-500';
      case 'citation_artifacts': return 'border-gray-500';
      default: return 'border-gray-500';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'meta_commentary': return 'Meta Commentary';
      case 'role_disclaimer': return 'AI Disclaimer';
      case 'placeholder': return 'Placeholder';
      case 'prompt_residue': return 'Prompt Residue';
      case 'duplicated_headers': return 'Duplicate Headers';
      case 'citation_artifacts': return 'Citation Artifacts';
      default: return type;
    }
  };

  const getAIScoreColor = (score: number) => {
    if (score >= 70) return 'text-red-600';
    if (score >= 40) return 'text-yellow-600';
    return 'text-green-600';
  };

  const getAIScoreLabel = (score: number) => {
    if (score >= 70) return 'High AI Likelihood';
    if (score >= 40) return 'Medium AI Likelihood';
    return 'Low AI Likelihood';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Shield className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">NoBotTrace</h1>
          </div>
          <p className="text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Detect and remove AI-generated content artifacts. Paste your text to scan for telltale signs of AI authorship.
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-500" />
                AI Content Detection
              </CardTitle>
              <CardDescription>Paste or type your text below to scan for AI-generated content patterns</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                {analysisResult ? (
                  <TaggedTextEditor
                    taggedText={analysisResult.taggedText}
                    detections={analysisResult.detections}
                    onTextChange={handleTextChange}
                    onApplyAction={applyAction}
                    onDetectionTextModified={handleDetectionTextModified}
                    placeholder="Paste your text here to scan for AI artifacts..."
                  />
                ) : (
                  <textarea
                    placeholder="Paste your text here to scan for AI artifacts..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onPaste={handlePaste}
                    className="w-full min-h-[300px] p-3 text-base leading-relaxed border rounded-md bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 whitespace-pre-wrap focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                )}

                {analysisResult && analysisResult.detections.length > 0 && (
                  <div className="absolute top-2 right-2">
                    <div className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                      {analysisResult.detections.length} artifacts
                    </div>
                  </div>
                )}
              </div>

              {analysisResult && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{analysisResult.statistics.totalWords}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Words</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{analysisResult.statistics.totalSentences}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Sentences</div>
                  </div>
                  <div className="text-center">
                    <div className={`text-2xl font-bold ${getAIScoreColor(analysisResult.statistics.aiLikelihoodScore)}`}>{analysisResult.statistics.aiLikelihoodScore}%</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">AI Likelihood</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600 flex items-center justify-center gap-1">
                      <Clock className="h-4 w-4" />
                      {analysisResult.processingTimeMs}ms
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Processing</div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button onClick={analyzeText} disabled={!text.trim() || isAnalyzing} className="flex items-center gap-2">
                  {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
                  {isAnalyzing ? "Scanning..." : "Scan for AI"}
                </Button>

                {(analysisResult || error) && (
                  <>
                    <Button variant="outline" onClick={cleanText}>Clear Text</Button>
                    <Button variant="outline" onClick={removeHighlights}>Clear Results</Button>
                  </>
                )}
              </div>

              {error && (
                <div className="p-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
                  <div className="flex items-center gap-2 text-red-800 dark:text-red-200">
                    <AlertCircle className="h-4 w-4" />
                    <span className="font-medium">Scan Failed</span>
                  </div>
                  <p className="text-red-700 dark:text-red-300 mt-1">{error}</p>
                </div>
              )}

              {analysisResult && analysisResult.detections.length > 0 && (
                <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold">AI Artifacts Detected ({analysisResult.detections.length})</h3>
                    <div className={`text-sm px-3 py-1 rounded-full ${
                      analysisResult.statistics.aiLikelihoodScore >= 70 ? 'bg-red-100 text-red-800' :
                      analysisResult.statistics.aiLikelihoodScore >= 40 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {getAIScoreLabel(analysisResult.statistics.aiLikelihoodScore)}
                    </div>
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                    💡 Tip: Hover over highlighted text for quick actions, or edit the text directly to remove artifacts.
                  </div>
                  <div className="space-y-3">
                    {analysisResult.detections.map((detection) => (
                      <div key={detection.id} className={`p-4 bg-white dark:bg-slate-700 rounded border-l-4 ${getTypeColor(detection.type)}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1">
                            {getSeverityIcon(detection.severity)}
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-medium">{getTypeLabel(detection.type)}</span>
                                <span className={`text-xs px-2 py-1 rounded-full ${
                                  detection.severity === 'high' ? 'bg-red-100 text-red-800' :
                                  detection.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-blue-100 text-blue-800'
                                }`}>
                                  {detection.severity}
                                </span>
                              </div>
                              <p className="text-sm text-slate-600 dark:text-slate-300 mb-2">{detection.message}</p>
                              <div className="text-xs bg-slate-100 dark:bg-slate-600 p-2 rounded mb-2 font-mono">"{detection.originalText}"</div>
                              {detection.explanation && <p className="text-xs text-slate-500 mb-2">{detection.explanation}</p>}
                              <div className="flex flex-wrap gap-2">
                                {detection.actions.map((action, index) => (
                                  <Button key={index} size="sm" variant={action.type === 'remove' ? 'destructive' : 'outline'} onClick={() => applyAction(detection.id, action)} className="text-xs h-7">{action.label}</Button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysisResult && analysisResult.detections.length === 0 && (
                <div className="mt-6 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
                  <div className="flex items-center gap-2 text-green-800 dark:text-green-200">
                    <CheckCircle className="h-4 w-4" />
                    <span className="font-medium">Clean Text Detected</span>
                  </div>
                  <p className="text-green-700 dark:text-green-300 mt-1">No AI artifacts found. This text appears to be human-written.<br /><span className="text-sm">AI Likelihood: {analysisResult.statistics.aiLikelihoodScore}%</span></p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="text-center mt-12 text-sm text-slate-500">
          <p>Built with Next.js and Tailwind CSS • AI Content Detection Engine</p>
        </div>
      </div>
    </div>
  );
}
