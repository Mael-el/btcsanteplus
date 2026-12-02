"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search } from "lucide-react";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export function SearchableSelect({
  value,
  options,
  onChange,
  placeholder = "Rechercher ou sélectionner...",
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label ?? "";
  const [query, setQuery] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();
  const normalizedQuery = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const filteredOptions = useMemo(() => options.filter((option) => (
    option.label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").includes(normalizedQuery)
  )), [options, normalizedQuery]);
  const selectableIndices = filteredOptions.flatMap((option, index) => option.disabled ? [] : [index]);
  const activeOptionIndex = selectableIndices.includes(activeIndex) ? activeIndex : selectableIndices[0];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node
        && !rootRef.current?.contains(event.target)
        && !optionsRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !inputRef.current || !optionsRef.current) return;
    const positionOptions = () => {
      const input = inputRef.current;
      const list = optionsRef.current;
      if (!input || !list) return;
      const rect = input.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const estimatedHeight = Math.min(240, filteredOptions.length * 38 + 10);
      const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      const availableHeight = Math.max(80, Math.min(240, openAbove ? spaceAbove : spaceBelow));
      Object.assign(list.style, {
        position: "fixed",
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        maxHeight: `${availableHeight}px`,
        top: openAbove ? `${Math.max(8, rect.top - Math.min(estimatedHeight, availableHeight) - 5)}px` : `${rect.bottom + 5}px`,
        visibility: "visible",
      });
    };
    positionOptions();
    window.addEventListener("resize", positionOptions);
    window.addEventListener("scroll", positionOptions, true);
    return () => {
      window.removeEventListener("resize", positionOptions);
      window.removeEventListener("scroll", positionOptions, true);
    };
  }, [open, filteredOptions.length]);

  const choose = (option: SelectOption) => {
    if (option.disabled) return;
    setQuery(option.label);
    setOpen(false);
    inputRef.current?.setCustomValidity("");
    onChange(option.value);
  };
  const moveActiveIndex = (direction: 1 | -1) => {
    if (!selectableIndices.length) return;
    const currentPosition = selectableIndices.indexOf(activeOptionIndex ?? -1);
    const nextPosition = currentPosition < 0
      ? direction === 1 ? 0 : selectableIndices.length - 1
      : (currentPosition + direction + selectableIndices.length) % selectableIndices.length;
    setActiveIndex(selectableIndices[nextPosition]);
  };

  return (
    <div className="searchable-select" ref={rootRef}>
      <div className="searchable-select-control">
        <Search size={16} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={resultsId}
          aria-activedescendant={open && activeOptionIndex !== undefined ? `${resultsId}-option-${activeOptionIndex}` : undefined}
          autoComplete="off"
          value={query}
          placeholder={placeholder}
          required
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setOpen(true);
            event.currentTarget.setCustomValidity("Sélectionnez un établissement dans les résultats.");
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && selectableIndices.length) {
              event.preventDefault();
              setOpen(true);
              moveActiveIndex(1);
            } else if (event.key === "ArrowUp" && selectableIndices.length) {
              event.preventDefault();
              setOpen(true);
              moveActiveIndex(-1);
            } else if (event.key === "Enter" && open && activeOptionIndex !== undefined) {
              event.preventDefault();
              choose(filteredOptions[activeOptionIndex]);
            } else if (event.key === "Escape") {
              setOpen(false);
              setQuery(selectedLabel);
              inputRef.current?.setCustomValidity("");
            }
          }}
        />
        <ChevronDown size={16} aria-hidden="true" />
      </div>
      {open && typeof document !== "undefined" && createPortal(
        <div ref={optionsRef} className="searchable-select-options" id={resultsId} role="listbox" style={{ visibility: "hidden" }}>
          {filteredOptions.length ? filteredOptions.map((option, index) => (
            <button
              type="button"
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.disabled || undefined}
              disabled={option.disabled}
              id={`${resultsId}-option-${index}`}
              className={index === activeOptionIndex ? "active" : ""}
              key={option.value}
              onPointerDown={(event) => event.preventDefault()}
              onMouseEnter={() => { if (!option.disabled) setActiveIndex(index); }}
              onClick={() => choose(option)}
            >
              {option.label}
            </button>
          )) : (
            <p className="searchable-select-empty">{options.length ? "Aucun établissement trouvé." : "Aucun établissement disponible."}</p>
          )}
          {filteredOptions.some((option) => option.disabled) && <p className="searchable-select-empty">Les lieux du répertoire public ne sont pas des établissements partenaires sélectionnables.</p>}
        </div>,
        document.body,
      )}
    </div>
  );
}
