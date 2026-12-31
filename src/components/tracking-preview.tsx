import * as React from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Collapse,
  Group,
  Stack,
  Text,
  Timeline,
  UnstyledButton,
} from "@mantine/core";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from "@untitledui/icons";
import { CopyChip } from "@/components/copy-chip";
import {
  formatTraceStatusTag,
  formatTraceTime,
  isTrackingDelayed,
} from "@/lib/tracking";
import type { PddTrackingSnapshot } from "@/types/pdd-order";

export interface LatestTrackingBarProps {
  snapshot: PddTrackingSnapshot;
  isExpanded: boolean;
  onToggle: () => void;
  showBottomBorder?: boolean;
}

/**
 * Focused 1-line latest tracking preview built with native Mantine primitives.
 */
export function LatestTrackingBar({
  snapshot,
  isExpanded,
  onToggle,
  showBottomBorder = true,
}: LatestTrackingBarProps) {
  const latest = snapshot.traces[0];
  if (!latest) return null;
  const isDelayed = isTrackingDelayed(snapshot);

  return (
    <Box
      style={{
        borderBottom: showBottomBorder
          ? "1px solid var(--mantine-color-default-border)"
          : undefined,
      }}
    >
      <UnstyledButton
        onClick={onToggle}
        aria-expanded={isExpanded}
        w="100%"
        px="md"
        py="xs"
      >
        <Group justify="space-between" wrap="nowrap" gap="md">
          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
            <Badge color="green" variant="dot" size="sm" style={{ flexShrink: 0 }}>
              Latest
            </Badge>
            <Text size="xs" fw={500} c="green" truncate="end">
              {latest.primaryText}
            </Text>
            <Text
              size="xs"
              c="dimmed"
              style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
            >
              {formatTraceTime(latest.time, "compact")}
            </Text>
          </Group>

          <Group gap="sm" wrap="nowrap" style={{ flexShrink: 0 }}>
            {isDelayed && (
              <Badge variant="light" size="sm" color="yellow">
                Delayed
              </Badge>
            )}
            <Text
              size="xs"
              fw={500}
              c="dimmed"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {isExpanded ? "Hide" : `Timeline (${snapshot.traces.length})`}
            </Text>
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </Group>
        </Group>
      </UnstyledButton>

      <Collapse expanded={isExpanded}>
        <TrackingTimelineDrawer snapshot={snapshot} />
      </Collapse>
    </Box>
  );
}

const DEFAULT_VISIBLE_TRACES = 3;

export function TrackingTimelineDrawer({
  snapshot,
  compact = false,
}: {
  snapshot: PddTrackingSnapshot;
  compact?: boolean;
}) {
  const [showAll, setShowAll] = React.useState(false);
  const traces = snapshot.traces;
  const isDelayed = isTrackingDelayed(snapshot);
  const visibleTraces = showAll
    ? traces
    : traces.slice(0, DEFAULT_VISIBLE_TRACES);
  const hiddenCount = traces.length - visibleTraces.length;

  return (
    <Stack
      gap="sm"
      px={compact ? "sm" : "md"}
      py="sm"
      style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}
    >
      {isDelayed && (
        <Alert
          color="yellow"
          variant="light"
          py="xs"
          px="sm"
          icon={<AlertTriangle size={14} />}
        >
          <Text size="xs" fw={500}>
            Carrier update delayed
            {traces[0]?.time
              ? ` · Last event ${formatTraceTime(traces[0].time, "short")}`
              : ""}
          </Text>
        </Alert>
      )}

      {snapshot.domesticTrackingNumber && (
        <Group gap={6} wrap="wrap">
          <Text size="xs" c="dimmed">
            First-mile
          </Text>
          <CopyChip
            value={snapshot.domesticTrackingNumber}
            label="domestic tracking number"
          />
          <ArrowRight size={14} />
          <Text size="xs" fw={500}>
            {snapshot.carrierName}
          </Text>
        </Group>
      )}

      <Timeline
        active={0}
        bulletSize={10}
        lineWidth={1.5}
        color="green"
        styles={{
          item: { marginTop: "var(--mantine-spacing-xs)", paddingBottom: 0 },
          itemTitle: { marginBottom: 2 },
        }}
      >
        {visibleTraces.map((trace, idx) => {
          const isLatest = idx === 0;
          const statusLabel = formatTraceStatusTag(
            trace.status,
            trace.statusTag
          );
          const subtitle = [
            trace.secondaryText,
            !compact ? statusLabel : null,
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <Timeline.Item
              key={`${trace.timeStamp}-${idx}`}
              style={idx === 0 ? { marginTop: 0 } : undefined}
              title={
                <Group justify="space-between" gap="xs" wrap="nowrap">
                  <Text
                    size="xs"
                    fw={isLatest ? 600 : 500}
                    c={isLatest ? "green" : undefined}
                  >
                    {trace.primaryText}
                  </Text>
                  <Text
                    size="xs"
                    c="dimmed"
                    style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatTraceTime(
                      trace.time,
                      compact ? "short" : "compact"
                    )}
                  </Text>
                </Group>
              }
            >
              {subtitle && (
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {subtitle}
                </Text>
              )}
            </Timeline.Item>
          );
        })}
      </Timeline>

      {traces.length > DEFAULT_VISIBLE_TRACES && (
        <Box>
          <Button
            variant="subtle"
            size="compact-xs"
            rightSection={
              showAll ? <ChevronUp size={14} /> : <ChevronDown size={14} />
            }
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll
              ? "Show fewer checkpoints"
              : `Show ${hiddenCount} earlier ${hiddenCount === 1 ? "checkpoint" : "checkpoints"}`}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
