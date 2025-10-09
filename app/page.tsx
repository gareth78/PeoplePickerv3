"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

interface Person {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
}

const DEBOUNCE_MS = 400;

export default function Home() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      setResults([]);
      setIsLoading(false);
      setError(null);
      setHasSearched(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    const timeout = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/okta/search?name=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Search failed");
        }

        const data = (await response.json()) as { users: Person[] };
        setResults(data.users);
        setHasSearched(true);
      } catch (fetchError) {
        if ((fetchError as Error).name === "AbortError") {
          return;
        }

        console.error(fetchError);
        setError("Something went wrong while searching Okta.");
      } finally {
        setIsLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const placeholderMessage = useMemo(() => {
    if (!query.trim()) {
      return "Start typing a name to search your Okta directory.";
    }

    if (isLoading) {
      return "Searching Okta...";
    }

    if (error) {
      return error;
    }

    if (hasSearched && results.length === 0) {
      return "No people found. Try a different spelling.";
    }

    return null;
  }, [error, hasSearched, isLoading, query, results.length]);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-4 text-center sm:text-left">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-500">PeoplePicker</p>
        <h1 className="text-4xl font-semibold text-foreground sm:text-5xl">
          Find anyone in your Okta directory
        </h1>
        <p className="text-base text-foreground/70">
          Enter a name to quickly search your organization&apos;s Okta users. Results update as you type.
        </p>
      </header>

      <div className="rounded-2xl border border-black/10 bg-white/70 p-6 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-white/5">
        <label className="flex flex-col gap-2" htmlFor="people-search">
          <span className="text-sm font-medium text-foreground">Search people</span>
          <div className="relative">
            <input
              id="people-search"
              type="search"
              autoComplete="off"
              placeholder="Type a name, e.g. Jane Smith"
              className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-base text-foreground shadow-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/50 dark:border-white/15 dark:bg-white/10"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setHasSearched(false);
              }}
            />
            {isLoading && (
              <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                <span className="h-2.5 w-2.5 animate-ping rounded-full bg-emerald-500" aria-hidden />
              </div>
            )}
          </div>
        </label>
      </div>

      {placeholderMessage ? (
        <div className="rounded-2xl border border-dashed border-black/10 p-8 text-center text-sm text-foreground/70 dark:border-white/15">
          {placeholderMessage}
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {results.map((person) => (
            <li
              key={person.id}
              className="flex items-center gap-4 rounded-2xl border border-black/10 bg-white/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/15 dark:bg-white/10"
            >
              <Avatar name={person.name} avatar={person.avatar} />
              <div className="flex flex-col">
                <span className="text-base font-semibold text-foreground">{person.name}</span>
                <span className="text-sm text-foreground/60">{person.email || "Email unavailable"}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Avatar({ name, avatar }: { name: string; avatar: string | null }) {
  const initials = useMemo(() => {
    if (!name.trim()) {
      return "?";
    }

    const letters = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");

    return letters || "?";
  }, [name]);

  if (avatar) {
    return (
      <Image
        src={avatar}
        alt={`${name} avatar`}
        width={48}
        height={48}
        className="h-12 w-12 rounded-full object-cover ring-2 ring-emerald-500/20"
        unoptimized
      />
    );
  }

  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-sm font-semibold text-emerald-600 ring-2 ring-emerald-500/20">
      {initials}
    </span>
  );
}
