import { StyleSheet, View } from "react-native";

type Point = readonly [x: number, y: number];
type Circle = { center: Point; radius: number; filled?: boolean };
type Box = { x: number; y: number; width: number; height: number; radius: number };

type Drawing = {
  viewBox: number;
  stroke: number;
  strokes: readonly (readonly Point[])[];
  circles?: readonly Circle[];
  boxes?: readonly Box[];
};

const DRAWINGS = {
  close: {
    viewBox: 12,
    stroke: 1.8,
    strokes: [
      [[2.5, 2.5], [9.5, 9.5]],
      [[9.5, 2.5], [2.5, 9.5]],
    ],
  },
  photo: {
    viewBox: 20,
    stroke: 1.7,
    strokes: [[[3, 14.5], [7.2, 10.8], [10.2, 13.3], [12.8, 11.1], [17.2, 14.7]]],
    circles: [{ center: [7.2, 8], radius: 1.4 }],
    boxes: [{ x: 2.5, y: 3.5, width: 15, height: 13, radius: 3 }],
  },
  open: {
    viewBox: 14,
    stroke: 1.7,
    strokes: [
      [[4.5, 9.5], [9.5, 4.5]],
      [[5.5, 4.5], [9.5, 4.5], [9.5, 8.5]],
    ],
  },
  send: {
    viewBox: 20,
    stroke: 2.4,
    strokes: [
      [[10, 16], [10, 4]],
      [[5, 9], [10, 4], [15, 9]],
    ],
  },
  backChevron: { viewBox: 22, stroke: 2.2, strokes: [[[13.5, 4.5], [7, 11], [13.5, 17.5]]] },
  backArrow: {
    viewBox: 24,
    stroke: 2,
    strokes: [
      [[20, 12], [4, 12]],
      [[11, 5], [4, 12], [11, 19]],
    ],
  },
  warning: {
    viewBox: 20,
    stroke: 1.7,
    strokes: [
      [[10, 3.2], [17.4, 16.1], [2.6, 16.1], [10, 3.2]],
      [[10, 8.3], [10, 11.9]],
    ],
    circles: [{ center: [10, 14], radius: 0.4, filled: true }],
  },
} as const satisfies Record<string, Drawing>;

export type GlyphName = keyof typeof DRAWINGS;

const segmentsOf = (points: readonly Point[]) => points.slice(1).map((end, index) => ({ start: points[index] ?? end, end }));

export function Glyph({ name, size, color }: { name: GlyphName; size: number; color: string }) {
  const { viewBox, stroke, strokes, circles = [], boxes = [] }: Drawing = DRAWINGS[name];
  const scale = size / viewBox;
  const thickness = stroke * scale;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      {boxes.map(({ x, y, width, height, radius }) => (
        <View
          key={`box-${x}-${y}`}
          style={[
            styles.part,
            {
              left: x * scale - thickness / 2,
              top: y * scale - thickness / 2,
              width: width * scale + thickness,
              height: height * scale + thickness,
              borderRadius: radius * scale + thickness / 2,
              borderWidth: thickness,
              borderColor: color,
            },
          ]}
        />
      ))}
      {circles.map(({ center: [x, y], radius, filled }) => {
        const outer = radius * scale + thickness / 2;
        return (
          <View
            key={`circle-${x}-${y}`}
            style={[
              styles.part,
              { left: x * scale - outer, top: y * scale - outer, width: 2 * outer, height: 2 * outer, borderRadius: outer },
              filled ? { backgroundColor: color } : { borderWidth: thickness, borderColor: color },
            ]}
          />
        );
      })}
      {strokes.flatMap(segmentsOf).map(({ start, end }) => {
        const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
        const length = Math.hypot(dx, dy) * scale + thickness;
        return (
          <View
            key={`${start.join()}-${end.join()}`}
            style={[
              styles.part,
              {
                left: ((start[0] + end[0]) / 2) * scale - length / 2,
                top: ((start[1] + end[1]) / 2) * scale - thickness / 2,
                width: length,
                height: thickness,
                borderRadius: thickness / 2,
                backgroundColor: color,
                transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ part: { position: "absolute" } });
