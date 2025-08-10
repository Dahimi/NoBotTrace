"use client";

import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertCircle, Info } from "lucide-react";

interface AIDetection {
  id: string;
  type: 'meta_commentary' | 'role_disclaimer' | 'placeholder' | 'prompt_residue' | 'duplicated_headers' | 'citation_artifacts';
  severity: 'low' | 'medium' | 'high';
  message: string;
  actions: Array<{
    type: 'remove' | 'fix' | 'replace';
    label: string;
    replacement?: string;
  }>;
  explanation?: string;
}

interface TaggedTextEditorProps {
  taggedText: string;
  detections: AIDetection[];
  onTextChange: (newText: string) => void;
  onApplyAction: (detectionId: string, action: any) => void;
  onDetectionTextModified: (detectionId: string) => void;
  className?: string;
  placeholder?: string;
}

interface ParsedTag {
  type: string;
  severity: string;
  actions: string[];
  id: string;
  content: string;
}

function TaggedTextEditorComponent({ 
  taggedText, 
  detections, 
  onTextChange, 
  onApplyAction,
  onDetectionTextModified,
  className = "",
  placeholder = "Enter your text here..."
}: TaggedTextEditorProps) {
  const [hoveredDetection, setHoveredDetection] = useState<string | null>(null);
  const [hoverTimeout, setHoverTimeout] = useState<NodeJS.Timeout | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  // Parse tagged text into components
  const parseTaggedText = (text: string) => {
    const parts: Array<{ type: 'text' | 'tag'; content: string; tag?: ParsedTag }> = [];
    
    // Regex to match our special tags: ⟪AI:type:severity:actions:id⟫content⟪/AI⟫
    const tagRegex = /⟪AI:([^:]+):([^:]+):([^:]+):([^⟫]+)⟫(.*?)⟪\/AI⟫/g;
    
    let lastIndex = 0;
    let match;
    
    while ((match = tagRegex.exec(text)) !== null) {
      // Add text before tag
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          content: text.slice(lastIndex, match.index)
        });
      }
      
      // Add tagged content
      const [, type, severity, actions, id, content] = match;
      parts.push({
        type: 'tag',
        content,
        tag: {
          type,
          severity,
          actions: actions.split(','),
          id,
          content
        }
      });
      
      lastIndex = match.index + match[0].length;
    }
    
    // Add remaining text
    if (lastIndex < text.length) {
      parts.push({
        type: 'text',
        content: text.slice(lastIndex)
      });
    }
    
    return parts;
  };

  const parts = parseTaggedText(taggedText);

  // Helper: unwrap a detection span in the DOM so its highlight disappears but text remains
  const unwrapDetectionById = (detectionId: string) => {
    if (!editorRef.current) return;
    const el = editorRef.current.querySelector<HTMLElement>(`[data-detection-id="${detectionId}"]`);
    if (!el || !el.parentNode) return;

    const parent = el.parentNode as HTMLElement;
    // Move all children out, then remove the element
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  };

  // If user types inside a detection, drop only that detection's wrapper
  const handleBeforeMutate = () => {
    if (!editorRef.current) return;
    const sel = document.getSelection();
    const node = sel?.anchorNode as Node | null;
    if (!node) return;
    const detectionEl = (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest('[data-detection-id]') as HTMLElement | null;
    if (detectionEl) {
      const id = detectionEl.getAttribute('data-detection-id') || '';
      if (id) {
        unwrapDetectionById(id);
        onDetectionTextModified(id);
      }
    }
  };

  // Handle text editing
  const handleInput = () => {
    if (!editorRef.current) return;
    const newText = editorRef.current.innerText || '';
    onTextChange(newText);
  };

  // Helper functions for styling
  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high': return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'medium': return <Info className="h-4 w-4 text-yellow-500" />;
      case 'low': return <CheckCircle className="h-4 w-4 text-blue-500" />;
      default: return <Info className="h-4 w-4 text-gray-500" />;
    }
  };

  const getHighlightColor = (type: string) => {
    switch (type) {
      case 'meta_commentary': return 'bg-red-200 border-red-400';
      case 'role_disclaimer': return 'bg-red-300 border-red-500';
      case 'placeholder': return 'bg-yellow-200 border-yellow-400';
      case 'prompt_residue': return 'bg-purple-200 border-purple-400';
      case 'duplicated_headers': return 'bg-orange-200 border-orange-400';
      case 'citation_artifacts': return 'bg-gray-200 border-gray-400';
      default: return 'bg-gray-200 border-gray-400';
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

  // Preserve formatting helper
  const preserveFormatting = (text: string) => {
    return text.split('\n').map((line, index, array) => (
      <span key={index}>
        {line}
        {index < array.length - 1 && <br />}
      </span>
    ));
  };

  const handleDetectionHover = (detectionId: string | null) => {
    if (hoverTimeout) {
      clearTimeout(hoverTimeout);
      setHoverTimeout(null);
    }
    
    if (detectionId) {
      setHoveredDetection(detectionId);
    } else {
      const timeout = setTimeout(() => {
        setHoveredDetection(null);
      }, 150);
      setHoverTimeout(timeout);
    }
  };

  return (
    <div className="relative">
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onBeforeInput={handleBeforeMutate}
        onPaste={handleBeforeMutate}
        onInput={handleInput}
        className={`min-h-[300px] p-3 text-base leading-relaxed border rounded-md bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 whitespace-pre-wrap focus:outline-none focus:ring-2 focus:ring-blue-500 ${className}`}
        style={{ wordBreak: 'break-word' }}
      >
        {parts.length === 0 && (
          <span className="text-slate-400">{placeholder}</span>
        )}
        {parts.map((part, index) => (
          part.type === 'tag' && part.tag ? (
            <div
              key={`${part.tag.id}-${index}`}
              className="relative inline-block"
              onMouseEnter={() => handleDetectionHover(part.tag!.id)}
              onMouseLeave={() => handleDetectionHover(null)}
            >
              <span
                data-detection-id={part.tag.id}
                data-type={part.tag.type}
                data-severity={part.tag.severity}
                className={`border-b-2 cursor-pointer transition-all duration-200 ${getHighlightColor(part.tag.type)} ${
                  hoveredDetection === part.tag.id ? 'scale-105 shadow-sm' : ''
                }`}
              >
                {preserveFormatting(part.content)}
              </span>
              
              {/* Hover tooltip */}
              {hoveredDetection === part.tag.id && (
                <div 
                  className="absolute z-10 bottom-full left-0 mb-2 w-80 p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg"
                  onMouseEnter={() => handleDetectionHover(part.tag!.id)}
                  onMouseLeave={() => handleDetectionHover(null)}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {getSeverityIcon(part.tag.severity)}
                    <span className="font-semibold text-sm">{getTypeLabel(part.tag.type)}</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      part.tag.severity === 'high' ? 'bg-red-100 text-red-800' :
                      part.tag.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {part.tag.severity}
                    </span>
                  </div>
                  
                  {/* Get detection details from props */}
                  {(() => {
                    const detection = detections.find(d => d.id === part.tag!.id);
                    return detection ? (
                      <>
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">{detection.message}</p>
                        <div className="flex flex-wrap gap-2">
                          {detection.actions.map((action, actionIndex) => (
                            <Button
                              key={actionIndex}
                              size="sm"
                              variant={action.type === 'remove' ? 'destructive' : 'outline'}
                              onClick={() => onApplyAction(detection.id, action)}
                              className="text-xs h-6"
                            >
                              {action.label}
                            </Button>
                          ))}
                        </div>
                      </>
                    ) : null;
                  })()}
                </div>
              )}
            </div>
          ) : (
            <span key={index}>{preserveFormatting(part.content)}</span>
          )
        ))}
      </div>
    </div>
  );
}

export default React.memo(TaggedTextEditorComponent, (prev, next) => {
  return prev.taggedText === next.taggedText && prev.detections === next.detections;
}); 