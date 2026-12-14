"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import {
  mqttClient,
  type MqttMessage,
  type MqttMessageHandler,
  type MqttPublishOptions,
  type MqttStatus,
} from "@/lib/mqtt/client";

/**
 * Live MQTT connection status — drive a header indicator or debug badge.
 * SSR-safe: renders `"idle"` on the server and during the first client paint.
 */
export function useMqttStatus(): MqttStatus {
  return useSyncExternalStore(
    (onChange) => mqttClient.onStatus(onChange),
    () => mqttClient.getStatus(),
    () => "idle" as MqttStatus,
  );
}

export interface UseMqttSubscriptionOptions {
  /** Skip subscribing while false (e.g. waiting on a machine id). Default: true. */
  enabled?: boolean;
}

/**
 * Subscribe to one or more MQTT topic filters for the lifetime of the
 * component. `handler` may change identity between renders without forcing a
 * re-subscribe — the latest one is always used.
 *
 * @example
 * useMqttSubscription("machines/+/status", (msg) => {
 *   console.log(msg.topic, msg.text);
 * });
 */
export function useMqttSubscription(
  topic: string | string[] | null | undefined,
  handler: MqttMessageHandler,
  options: UseMqttSubscriptionOptions = {},
): void {
  const { enabled = true } = options;

  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  // Collapse the topic(s) into a primitive key so an inline array prop does
  // not re-subscribe on every render.
  const topicKey = Array.isArray(topic)
    ? topic.join(" ")
    : (topic ?? "");
  const topics = useMemo<string[]>(
    () => (topicKey ? topicKey.split(" ") : []),
    [topicKey],
  );

  useEffect(() => {
    if (!enabled || topics.length === 0) return;

    const stableHandler: MqttMessageHandler = (message) =>
      handlerRef.current(message);
    const unsubscribes = topics.map((t) =>
      mqttClient.subscribe(t, stableHandler),
    );

    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [topics, enabled]);
}

/**
 * Like {@link useMqttSubscription}, but parses each payload as JSON and hands
 * the typed value to `handler`. Non-JSON payloads are logged and skipped.
 *
 * @example
 * useMqttJson<{ status: string }>("machines/M001/status", (data) => {
 *   setStatus(data.status);
 * });
 */
export function useMqttJson<T>(
  topic: string | string[] | null | undefined,
  handler: (data: T, message: MqttMessage) => void,
  options?: UseMqttSubscriptionOptions,
): void {
  useMqttSubscription(
    topic,
    (message) => {
      let data: T;
      // PLC/embedded publishers leave raw control bytes in fixed-width
      // string fields (STX, NUL padding, ...) — an unescaped control char
      // inside a JSON string makes JSON.parse throw. Strip C0 controls
      // and a leading BOM; escape tab/CR/LF only inside quoted strings.
      const raw = message.text
        .replace(/^\uFEFF/, "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
        .replace(/"(?:[^"\\]|\\[\s\S])*"/g, (quoted) =>
          quoted
            .replace(/\r/g, "\\r")
            .replace(/\n/g, "\\n")
            .replace(/\t/g, "\\t"),
        );
      try {
        data = JSON.parse(raw) as T;
      } catch {
        console.warn(
          `[mqtt] ignoring non-JSON payload on "${message.topic}":`,
          JSON.stringify(raw),
        );
        return;
      }
      handler(data, message);
    },
    options,
  );
}

/** Returns a stable `publish(topic, payload, options?)` function. */
export function useMqttPublish() {
  return useMemo(
    () =>
      (
        topic: string,
        payload: string | Uint8Array,
        publishOptions?: MqttPublishOptions,
      ) => mqttClient.publish(topic, payload, publishOptions),
    [],
  );
}
