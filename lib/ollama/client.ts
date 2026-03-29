import { Ollama } from "ollama"

import { appEnv } from "@/lib/env"

type OllamaMessage = { role: "system" | "user"; content: string }

interface JsonBlockResult<T> {
  content: T | null
  raw: string
}

interface OllamaChatOptions {
  format?: string | Record<string, unknown>
}

interface OllamaJsonOptions<T> extends OllamaChatOptions {
  normalize?: (value: unknown) => T | null
}

function extractJson(raw: string): string {
  const fencedMatch = raw.match(/```json\s*([\s\S]+?)```/i)
  if (fencedMatch) {
    return fencedMatch[1].trim()
  }

  const objectStart = raw.indexOf("{")
  const arrayStart = raw.indexOf("[")
  const firstStart =
    objectStart === -1 ? arrayStart : arrayStart === -1 ? objectStart : Math.min(objectStart, arrayStart)

  if (firstStart !== -1) {
    const candidate = raw.slice(firstStart).trim()
    const balanced = findBalancedJson(candidate)
    if (balanced) {
      return balanced
    }
  }

  return raw.trim()
}

function findBalancedJson(raw: string): string | null {
  const stack: string[] = []
  let startIndex = -1
  let inString = false
  let escaped = false

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]

    if (startIndex === -1) {
      if (char === "{" || char === "[") {
        startIndex = index
        stack.push(char)
      }
      continue
    }

    if (escaped) {
      escaped = false
      continue
    }

    if (char === "\\") {
      escaped = true
      continue
    }

    if (char === '"') {
      inString = !inString
      continue
    }

    if (inString) {
      continue
    }

    if (char === "{" || char === "[") {
      stack.push(char)
      continue
    }

    if (char === "}" || char === "]") {
      const expected = char === "}" ? "{" : "["
      if (stack.at(-1) !== expected) {
        return null
      }

      stack.pop()
      if (stack.length === 0) {
        return raw.slice(startIndex, index + 1)
      }
    }
  }

  return null
}

function parseJson(raw: string): unknown | null {
  try {
    return JSON.parse(extractJson(raw))
  } catch {
    return null
  }
}

function buildRepairMessages(
  messages: OllamaMessage[],
  raw: string,
  format?: string | Record<string, unknown>
): OllamaMessage[] {
  return [
    {
      role: "system",
      content:
        "Rewrite the supplied model output into valid JSON only. Do not add facts, do not add markdown, and preserve the original meaning as closely as possible.",
    },
    {
      role: "user",
      content: `Original task:\n${messages
        .map((message) => `${message.role.toUpperCase()}:\n${message.content}`)
        .join("\n\n")}\n\nExpected JSON contract:\n${JSON.stringify(
        format ?? "json",
        null,
        2
      )}\n\nRaw model output to repair:\n${raw}`,
    },
  ]
}

export async function ollamaChat(messages: OllamaMessage[], chatOptions: OllamaChatOptions = {}) {
  const client = new Ollama({ host: appEnv.ollamaHost })
  return client.chat({
    model: appEnv.ollamaModel,
    messages,
    format: chatOptions.format,
    think: false,
    options: {
      temperature: 0,
      num_predict: 700,
    },
  })
}

export async function ollamaJson<T>(messages: OllamaMessage[], options: OllamaJsonOptions<T> = {}): Promise<JsonBlockResult<T>> {
  const format = options.format ?? "json"
  const attempts: OllamaMessage[][] = [messages]
  const raws: string[] = []

  for (let attemptIndex = 0; attemptIndex < attempts.length; attemptIndex += 1) {
    const response = await ollamaChat(attempts[attemptIndex], { format })
    const raw = response.message.content
    raws.push(raw)

    const parsed = parseJson(raw)
    const normalized = parsed ? (options.normalize?.(parsed) ?? (parsed as T)) : null
    if (normalized) {
      return {
        content: normalized,
        raw,
      }
    }

    if (attemptIndex === 0) {
      attempts.push(buildRepairMessages(messages, raw, format))
    }
  }

  return {
    content: null,
    raw: raws.join("\n\n---\n\n"),
  }
}
