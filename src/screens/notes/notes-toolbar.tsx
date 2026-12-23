import { Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { findNodeHandle } from 'react-native';

import { HeaderGlassGroup } from '@/components/header-glass-group';
import { useTheme } from '@/hooks/use-theme';
import { HeaderIconButton } from '@/screens/notes/header-icon-button';
import { MarkupButton } from '@/screens/notes/markup-button';

export type NoteAction =
  | 'new'
  | 'undo'
  | 'redo'
  | 'format'
  | 'checklist'
  | 'table'
  | 'attach'
  | 'siri'
  | 'markup'
  | 'recognize';

type NotesToolbarProps = {
  canUndo: boolean;
  canRedo: boolean;
  canFormat: boolean;
  hasInk: boolean;
  isMarkupActive: boolean;
  onAction: (action: NoteAction) => void;
  /** The anchor is the Share button's native tag, so the share sheet can point at it. */
  onShare: (anchor?: number) => void;
  onSearch: (query: string) => void;
};

/** Fills the native header. It only reports what was tapped; the screen decides what to do. */
export function NotesToolbar({
  canUndo,
  canRedo,
  canFormat,
  hasInk,
  isMarkupActive,
  onAction,
  onShare,
  onSearch,
}: NotesToolbarProps) {
  const theme = useTheme();

  return (
    <>
      <Stack.Toolbar placement="left">
        {/* separateBackground keeps this out of the undo/redo group. */}
        <Stack.Toolbar.Button
          icon="square.and.pencil"
          accessibilityLabel="New note"
          separateBackground
          onPress={() => onAction('new')}
        />
        <Stack.Toolbar.Button
          icon="arrow.uturn.backward"
          accessibilityLabel="Undo"
          disabled={!canUndo}
          onPress={() => onAction('undo')}
        />
        <Stack.Toolbar.Button
          icon="arrow.uturn.forward"
          accessibilityLabel="Redo"
          disabled={!canRedo}
          onPress={() => onAction('redo')}
        />
      </Stack.Toolbar>

      <Stack.Title asChild>
        <HeaderGlassGroup
          onPress={onAction}
          items={[
            { id: 'format', icon: 'textformat', size: 28, label: 'Text format', disabled: !canFormat },
            { id: 'checklist', icon: 'checklist', size: 27, label: 'Checklist' },
            { id: 'table', icon: 'tablecells', size: 27, label: 'Table' },
            { id: 'attach', icon: 'paperclip', size: 25, label: 'Attach' },
            { id: 'siri', icon: 'siri', size: 25, label: 'Siri' },
          ]}
        />
      </Stack.Title>

      <Stack.Toolbar placement="right">
        <Stack.Toolbar.View>
          <MarkupButton active={isMarkupActive} onPress={() => onAction('markup')} />
        </Stack.Toolbar.View>
        <Stack.Toolbar.View>
          <HeaderIconButton
            aria-label="Share"
            disabled={!hasInk}
            onPress={(event) => onShare(findNodeHandle(event.currentTarget) ?? undefined)}>
            <SymbolView name="square.and.arrow.up" size={25} tintColor={theme.text} />
          </HeaderIconButton>
        </Stack.Toolbar.View>
        {process.env.EXPO_OS === 'ios' && (
          <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
            <Stack.Toolbar.MenuAction disabled={!hasInk} onPress={() => onAction('recognize')}>
              Recognize Handwriting
            </Stack.Toolbar.MenuAction>
          </Stack.Toolbar.Menu>
        )}
      </Stack.Toolbar>

      <Stack.SearchBar
        placement="integrated"
        placeholder="Search"
        hideNavigationBar={false}
        hideWhenScrolling={false}
        onChangeText={(event) => onSearch(event.nativeEvent.text)}
      />
    </>
  );
}
