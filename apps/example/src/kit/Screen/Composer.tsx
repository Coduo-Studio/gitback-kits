import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { QUESTIONS, type GitbackAction } from "../actions";
import { RoundButton } from "../Look/controls";
import { ComposerField, DetailsField, type FieldHandle } from "../Look/fields";
import { Thumbnail } from "../Look/ScreenshotSlot";
import { useTheme, wellRadius } from "../Look/theme";
import { fieldLimits, type Draft } from "../posts";

type ComposerProps = {
  tab: GitbackAction;
  draft: Draft;
  postsSent: number;
  sending: boolean;
  canSend: boolean;
  onEdit: (change: Partial<Draft>) => void;
  onAddScreenshot: () => void;
  onSend: () => void;
};

const roomForCarriedText = (limit: number, text: string) => Math.max(limit, text.length);

export function Composer({ tab, draft, postsSent, sending, canSend, onEdit, onAddScreenshot, onSend }: ComposerProps) {
  const theme = useTheme();
  const detailsField = useRef<FieldHandle>(null);
  const isSupport = tab === "support";
  const limits = fieldLimits(tab, draft);
  return (
    <View style={[styles.composer, { backgroundColor: theme.colors.background, borderRadius: wellRadius(theme) }]}>
      {draft.screenshot && !isSupport ? (
        <View style={styles.screenshot}>
          <Thumbnail uri={draft.screenshot.uri} disabled={sending} onRemove={() => onEdit({ screenshot: null })} />
        </View>
      ) : null}
      <View style={styles.line}>
        <View key={postsSent} style={styles.words}>
          <ComposerField
            isMessage={isSupport}
            autoFocus={postsSent === 0}
            value={draft.title}
            onChangeText={(title) => onEdit({ title })}
            placeholder={QUESTIONS[tab]}
            maxLength={roomForCarriedText(limits.title, draft.title)}
            editable={!sending}
            onSubmit={() => detailsField.current?.focus()}
          />
          {isSupport ? null : (
            <DetailsField
              ref={detailsField}
              inComposer
              value={draft.details}
              onChangeText={(details) => onEdit({ details })}
              placeholder="Details (optional)"
              maxLength={roomForCarriedText(limits.details, draft.details)}
              editable={!sending}
            />
          )}
        </View>
        {isSupport ? null : <RoundButton glyph="photo" label="Add screenshot" disabled={sending} onPress={onAddScreenshot} />}
        <RoundButton glyph="send" label={sending ? "Sending" : "Send"} primary busy={sending} disabled={!sending && !canSend} onPress={onSend} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { flexShrink: 1, padding: 8 },
  screenshot: { marginLeft: 12, marginBottom: 8 },
  line: { flexShrink: 1, flexDirection: "row", alignItems: "flex-end", gap: 4 },
  words: { flex: 1, alignSelf: "stretch", justifyContent: "flex-end", paddingVertical: 8, paddingLeft: 12, paddingRight: 8 },
});
