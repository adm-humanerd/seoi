import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { ReactRenderer } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import Suggestion from '@tiptap/suggestion';
import tippy from 'tippy.js';

// Custom styles to override default Tippy dark theme
const SLASH_THEME_STYLES = `
  .tippy-box[data-theme~='slash-menu'] {
    background-color: transparent !important;
    box-shadow: none !important;
    border: none !important;
  }
  .tippy-box[data-theme~='slash-menu'] > .tippy-content {
    padding: 0 !important;
  }
  .tippy-box[data-theme~='slash-menu'] > .tippy-arrow {
    display: none !important;
  }
`;

export const CommandList = forwardRef((props: any, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      props.command(item);
    }
  };

  useEffect(() => {
    setSelectedIndex(0);
  }, [props.items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelectedIndex((selectedIndex + 1) % props.items.length);
        return true;
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  return (
    <>
      <style>{SLASH_THEME_STYLES}</style>
      <div className="bg-white border border-slate-100 rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] overflow-hidden min-w-[280px] p-1.5 text-sm animate-[slideIn_0.1s_ease-out]">
        <div className="px-2 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">기본 블록</div>
        {props.items.length ? (
          props.items.map((item: any, index: number) => (
            <button
              key={index}
              className={`w-full text-left px-3 py-2.5 flex items-center gap-3 rounded-lg transition-all duration-200 ${
                index === selectedIndex 
                  ? 'bg-brand-sage/10 text-brand-black shadow-sm ring-1 ring-brand-sage/20' 
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
              onClick={() => selectItem(index)}
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
                index === selectedIndex 
                  ? 'bg-white text-brand-sage shadow-sm' 
                  : 'bg-slate-100 text-slate-500'
              }`}>
                {item.icon}
              </div>
              <div>
                <div className="font-bold text-xs">{item.title}</div>
                <div className={`text-[10px] ${index === selectedIndex ? 'text-brand-sage/80' : 'text-slate-400'}`}>{item.description}</div>
              </div>
            </button>
          ))
        ) : (
          <div className="px-3 py-4 text-center text-slate-400 text-xs">결과 없음</div>
        )}
      </div>
    </>
  );
});

export const renderItems = () => {
  let component: ReactRenderer | null = null;
  let popup: any | null = null;

  return {
    onStart: (props: any) => {
      component = new ReactRenderer(CommandList, {
        props,
        editor: props.editor,
      });

      if (!props.clientRect) return;

      popup = tippy('body', {
        getReferenceClientRect: props.clientRect,
        appendTo: () => document.body,
        content: component.element,
        showOnCreate: true,
        interactive: true,
        trigger: 'manual',
        placement: 'bottom-start',
        zIndex: 9999,
        theme: 'slash-menu', // Apply custom transparent theme
        arrow: false,        // Disable default arrow
        offset: [0, 8],      // Add slight spacing
      });
    },
    onUpdate(props: any) {
      component?.updateProps(props);
      if (!props.clientRect) return;
      popup?.[0].setProps({ getReferenceClientRect: props.clientRect });
    },
    onKeyDown(props: any) {
      if (props.event.key === 'Escape') {
        popup?.[0].hide();
        return true;
      }
      return (component?.ref as any)?.onKeyDown(props);
    },
    onExit() {
      popup?.[0].destroy();
      component?.destroy();
    },
  };
};

export const getSuggestionItems = (query: string, imageInputId: string) => {
  return [
    {
      title: '제목 2 (H2)',
      description: '중간 제목',
      icon: <span className="font-bold text-sm">H2</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
      },
    },
    {
      title: '제목 3 (H3)',
      description: '소제목',
      icon: <span className="font-bold text-sm">H3</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run();
      },
    },
    {
      title: '제목 4 (H4)',
      description: '작은 소제목',
      icon: <span className="font-bold text-sm">H4</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 4 }).run();
      },
    },
    {
      title: '텍스트 (Text)',
      description: '일반 본문으로 전환',
      icon: <span className="text-xs font-serif">Aa</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setParagraph().run();
      },
    },
    {
      title: '글머리 기호 목록',
      description: 'Bullet List',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleBulletList().run();
      },
    },
    {
      title: '번호 매기기 목록',
      description: 'Ordered List',
      icon: <span className="text-xs font-bold">1.</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleOrderedList().run();
      },
    },
    {
      title: '인용구',
      description: 'Quote Block',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleBlockquote().run();
      },
    },
    {
      title: '코드 블록',
      description: 'Code Block',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      },
    },
    {
      title: '구분선',
      description: 'Divider',
      icon: <span className="text-xs font-bold">---</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setHorizontalRule().run();
      },
    },
    {
      title: '이미지',
      description: '이미지 업로드',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).run();
        document.getElementById(imageInputId)?.click();
      },
    },
  ].filter(item => item.title.toLowerCase().includes(query.toLowerCase()));
};

export const createSlashCommandExtension = (imageInputId: string) => {
  return Extension.create({
    name: 'slashCommand',
    addOptions() {
      return {
        suggestion: {
          char: '/',
          command: ({ editor, range, props }: any) => {
            props.command({ editor, range });
          },
        },
      };
    },
    addProseMirrorPlugins() {
      return [
        Suggestion({
          editor: this.editor,
          ...this.options.suggestion,
          items: ({ query }) => getSuggestionItems(query, imageInputId),
          render: renderItems,
        }),
      ];
    },
  });
};