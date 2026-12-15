'use client';

import React from 'react';

export type ParsedNode =
  | { type: 'text'; content: string }
  | { type: 'bold'; content: string }
  | { type: 'line'; items: ParsedNode[] }
  | { type: 'paragraph'; items: ParsedNode[] }
  | { type: 'list-item'; label?: string; value: string };

/**
 * Parse markdown text into structured nodes for clean rendering.
 */
export function parseMarkdown(text: string): ParsedNode[] {
  const lines = text.split('\n');
  const nodes: ParsedNode[] = [];
  let currentParagraph: ParsedNode[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      if (currentParagraph.length > 0) {
        nodes.push({ type: 'paragraph', items: currentParagraph });
        currentParagraph = [];
      }
      continue;
    }

    // Check for list items starting with - or *
    const listMatch = trimmed.match(/^[-*]\s(.*)$/);
    if (listMatch) {
      if (currentParagraph.length > 0) {
        nodes.push({ type: 'paragraph', items: currentParagraph });
        currentParagraph = [];
      }

      const content = listMatch[1].trimStart();
      // Check for bold label followed by colon (e.g., "**Doctor:** Dr. Name")
      const labelMatch = content.match(/^\*\*([^*]+)\*\*:(.*)$/);

      if (labelMatch) {
        nodes.push({
          type: 'list-item',
          label: labelMatch[1],
          value: labelMatch[2].trimStart(),
        });
      } else {
        // Just a regular list item
        nodes.push({
          type: 'list-item',
          value: content,
        });
      }
      continue;
    }

    // Regular line with potential bold text
    currentParagraph.push(...parseLine(trimmed));
  }

  if (currentParagraph.length > 0) {
    nodes.push({ type: 'paragraph', items: currentParagraph });
  }

  return nodes;
}

/**
 * Parse a single line and extract bold text markers.
 */
function parseLine(text: string): ParsedNode[] {
  const nodes: ParsedNode[] = [];
  const remaining = text;
  const boldRegex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match;

  while ((match = boldRegex.exec(remaining)) !== null) {
    // Add text before the bold section
    if (match.index > lastIndex) {
      nodes.push({
        type: 'text',
        content: remaining.substring(lastIndex, match.index),
      });
    }

    // Add the bold section
    nodes.push({
      type: 'bold',
      content: match[1],
    });

    lastIndex = boldRegex.lastIndex;
  }

  // Add remaining text
  if (lastIndex < remaining.length) {
    nodes.push({
      type: 'text',
      content: remaining.substring(lastIndex),
    });
  }

  if (nodes.length === 0) {
    nodes.push({ type: 'text', content: text });
  }

  return nodes;
}

/**
 * Recursively render parsed markdown nodes to React elements.
 */
export function renderMarkdown(
  nodes: ParsedNode[],
  key?: string | number,
): React.ReactNode {
  return nodes.map((node, idx) => {
    const nodeKey = `${key ?? 'md'}-${idx}`;

    switch (node.type) {
      case 'text':
        return React.createElement('span', { key: nodeKey }, node.content);

      case 'bold':
        return React.createElement(
          'strong',
          { key: nodeKey, className: 'font-semibold' },
          node.content,
        );

      case 'paragraph':
        return React.createElement(
          'p',
          { key: nodeKey, className: 'mb-3 leading-relaxed' },
          renderMarkdown(node.items, `${nodeKey}-p`),
        );

      case 'line':
        return React.createElement(
          'div',
          { key: nodeKey },
          renderMarkdown(node.items, `${nodeKey}-line`),
        );

      case 'list-item':
        return React.createElement(
          'div',
          {
            key: nodeKey,
            className:
              'mb-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 sm:text-sm',
          },
          node.label
            ? React.createElement(
                React.Fragment,
                null,
                React.createElement(
                  'strong',
                  { className: 'font-semibold' },
                  node.label,
                ),
                ': ',
                node.value,
              )
            : renderMarkdown(parseLine(node.value), `${nodeKey}-val`),
        );

      default:
        return null;
    }
  });
}
