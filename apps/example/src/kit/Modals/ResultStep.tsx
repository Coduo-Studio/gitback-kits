import type { ComponentProps } from "react";
import { PrimaryPill } from "../Look/controls";
import { PostCard } from "../Look/ResultCards";
import { Footer } from "../Look/Shell";

export function ResultStep({ onDone, ...card }: ComponentProps<typeof PostCard> & { onDone: () => void }) {
  return (
    <>
      <PostCard {...card} />
      <Footer>
        <PrimaryPill label="Done" onPress={onDone} />
      </Footer>
    </>
  );
}
