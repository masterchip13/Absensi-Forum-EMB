import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Menu } from 'lucide-react';

export interface NavDropdownItem<T extends string = string> {
  id: T;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  highlight?: boolean;
}

export interface NavDropdownGroup<T extends string = string> {
  title: string;
  items: NavDropdownItem<T>[];
}

interface NavDropdownProps<T extends string> {
  groups: NavDropdownGroup<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  menuLabel?: string;
}

export function NavDropdown<T extends string>({
  groups,
  activeId,
  onSelect,
  menuLabel = 'Menu'
}: NavDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const allItems = groups.flatMap((g) => g.items);
  const activeItem = allItems.find((item) => item.id === activeId) || allItems[0];
  const activeGroup = groups.find((g) => g.items.some((i) => i.id === activeId));
  const useTwoColumns = groups.length >= 2 && allItems.length > 5;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer min-w-[200px] sm:min-w-[240px] ${
          isOpen
            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
            : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-300'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`shrink-0 ${
              isOpen ? 'text-amber-400' : activeItem?.highlight ? 'text-rose-600' : 'text-slate-700'
            }`}
          >
            {activeItem ? activeItem.icon : <Menu className="w-4 h-4" />}
          </span>
          <span className="flex flex-col items-start text-left min-w-0">
            <span
              className={`text-[10px] font-medium leading-none mb-0.5 truncate ${
                isOpen ? 'text-slate-300' : 'text-slate-400'
              }`}
            >
              {activeGroup ? `${menuLabel} · ${activeGroup.title}` : menuLabel}
            </span>
            <span className="text-xs font-bold leading-tight truncate max-w-[165px] sm:max-w-[210px]">
              {activeItem?.label}
            </span>
          </span>
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {typeof activeItem?.badge === 'number' && (
            <span
              className={`text-[11px] font-bold tabular-nums ${
                isOpen ? 'text-amber-300' : 'text-slate-500'
              }`}
            >
              {activeItem.badge}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-slate-300' : 'text-slate-500'
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          className={`absolute left-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 animate-fade-in max-h-[75vh] overflow-y-auto ${
            useTwoColumns
              ? 'w-[calc(100vw-2rem)] sm:w-[480px] max-w-[92vw]'
              : 'w-[calc(100vw-2rem)] sm:w-72 max-w-[92vw]'
          }`}
        >
          <div className={useTwoColumns ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-3'}>
            {groups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                  {group.title}
                </div>
                <div className="space-y-0.5 pt-0.5">
                  {group.items.map((item) => {
                    const isActive = item.id === activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onSelect(item.id);
                          setIsOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          isActive
                            ? item.highlight
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-900 text-white'
                            : item.highlight
                            ? 'text-rose-700 hover:bg-rose-50'
                            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0">{item.icon}</span>
                          <span className="truncate whitespace-nowrap">{item.label}</span>
                        </span>

                        <span className="flex items-center gap-1.5 shrink-0">
                          {typeof item.badge === 'number' && (
                            <span
                              className={`text-[11px] tabular-nums ${
                                isActive
                                  ? 'text-white/80'
                                  : item.id === 'absensi'
                                  ? 'text-amber-700 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
