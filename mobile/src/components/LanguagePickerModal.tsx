import { useState } from 'react';
import {
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Language } from '@/src/api/types';
import { useT, type StringKey } from '@/src/i18n';
import { useThemeColor } from './Themed';

type Props = {
  visible: boolean;
  languages: Language[];
  selected: string;
  onSelect: (language: string) => void;
  onClose: () => void;
  title?: string;
  // "Multiple" mode: pick up to `maxSelected` targets. Only shown when
  // `onSelectMany` is given.
  multiMode?: boolean;
  onMultiModeChange?: (multi: boolean) => void;
  selectedMany?: string[];
  onSelectMany?: (languages: string[]) => void;
  maxSelected?: number;
};

type Section = { title: string; data: Language[] };

function matches(language: Language, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    language.name.toLowerCase().includes(q) || language.native_name.toLowerCase().includes(q)
  );
}

function buildSections(
  languages: Language[],
  query: string,
  t: (key: StringKey) => string
): Section[] {
  const visible = languages.filter((l) => matches(l, query));
  if (!visible.some((l) => l.group)) return [{ title: t('translate.languages'), data: visible }];
  return [
    { title: t('translate.indianLanguages'), data: visible.filter((l) => l.group === 'indian') },
    { title: t('translate.otherLanguages'), data: visible.filter((l) => l.group !== 'indian') },
  ].filter((section) => section.data.length > 0);
}

export function LanguagePickerModal({
  visible,
  languages,
  selected,
  onSelect,
  onClose,
  title,
  multiMode = false,
  onMultiModeChange,
  selectedMany = [],
  onSelectMany,
  maxSelected = 3,
}: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const background = useThemeColor({}, 'background');
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  const mutedText = useThemeColor({}, 'mutedText');
  const tint = useThemeColor({}, 'tint');

  const [query, setQuery] = useState('');
  // Edited locally; only applied when the user taps Done.
  const [draft, setDraft] = useState<string[] | null>(null);
  const many = draft ?? selectedMany;

  const sections = buildSections(languages, query.trim(), t);
  const showMulti = !!onSelectMany && multiMode;

  function close() {
    setQuery('');
    setDraft(null);
    onClose();
  }

  function toggleMany(name: string) {
    if (many.includes(name)) setDraft(many.filter((n) => n !== name));
    else if (many.length < maxSelected) setDraft([...many, name]);
  }

  function finishMany() {
    if (many.length > 0) onSelectMany?.(many);
    close();
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent navigationBarTranslucent 
      animationType="slide"
      onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t('common.close')}>
        <View />
      </Pressable>
      <View
        style={[styles.sheet, { backgroundColor: background, paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.header, { borderColor: border }]}>
          <Text style={[styles.title, { color: text }]}>{title ?? t('translate.translateIntoTitle')}</Text>
          {showMulti ? (
            <Pressable
              onPress={finishMany}
              disabled={many.length === 0}
              accessibilityRole="button"
              accessibilityLabel={t('common.done')}
              style={styles.headerButton}
              hitSlop={8}>
              <Text style={{ color: tint, fontWeight: '700', opacity: many.length ? 1 : 0.4 }}>
                {t('common.done')}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={styles.headerButton}
              hitSlop={8}>
              <Ionicons name="close" size={24} color={mutedText} />
            </Pressable>
          )}
        </View>

        {onSelectMany && (
          <View style={[styles.multiRow, { borderColor: border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: text }]}>{t('translate.multiple')}</Text>
              <Text style={[styles.hint, { color: mutedText }]}>
                {multiMode
                  ? t('translate.multiPicked', { count: many.length, max: maxSelected })
                  : t('translate.multiHint', { max: maxSelected })}
              </Text>
            </View>
            <Switch
              value={multiMode}
              onValueChange={(value) => {
                setDraft(null);
                onMultiModeChange?.(value);
              }}
              accessibilityLabel={t('translate.multiple')}
            />
          </View>
        )}

        <View style={[styles.searchBox, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="search" size={18} color={mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('translate.searchPlaceholder')}
            placeholderTextColor={mutedText}
            style={[styles.searchInput, { color: text }]}
            autoCorrect={false}
            accessibilityLabel={t('translate.searchLabel')}
          />
        </View>

        <SectionList
          sections={sections}
          keyExtractor={(item) => item.name}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: mutedText }]}>{t('translate.noMatch', { query })}</Text>
          }
          renderSectionHeader={({ section }) => (
            <Text style={[styles.sectionTitle, { color: mutedText }]}>{section.title}</Text>
          )}
          renderItem={({ item }) => {
            const isSelected = showMulti ? many.includes(item.name) : item.name === selected;
            const blocked = showMulti && !isSelected && many.length >= maxSelected;
            return (
              <Pressable
                onPress={() => {
                  if (showMulti) {
                    toggleMany(item.name);
                  } else {
                    onSelect(item.name);
                    close();
                  }
                }}
                disabled={blocked}
                accessibilityRole={showMulti ? 'checkbox' : 'button'}
                accessibilityState={{ selected: isSelected, checked: isSelected, disabled: blocked }}
                accessibilityLabel={item.beta ? t('translate.betaLabel', { name: item.name }) : item.name}
                style={[styles.row, { borderColor: border, opacity: blocked ? 0.4 : 1 }]}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, { color: text }]} numberOfLines={1}>
                    {item.name} · {item.native_name}
                  </Text>
                  {item.beta && (
                    <View style={[styles.beta, { borderColor: mutedText }]}>
                      <Text style={[styles.betaLabel, { color: mutedText }]}>{t('translate.beta')}</Text>
                    </View>
                  )}
                </View>
                {showMulti ? (
                  <Ionicons
                    name={isSelected ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={isSelected ? tint : mutedText}
                  />
                ) : (
                  isSelected && <Ionicons name="checkmark" size={20} color={tint} />
                )}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    maxHeight: '80%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  multiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  hint: {
    fontSize: 12,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 15,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
  },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  rowLabel: {
    fontSize: 16,
    flexShrink: 1,
  },
  beta: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  betaLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  empty: {
    padding: 20,
    textAlign: 'center',
  },
});
