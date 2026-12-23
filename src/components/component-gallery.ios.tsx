import { Host } from '@expo/ui';
import {
  Alert,
  BottomSheet,
  Button,
  Chart,
  ColorPicker,
  ConfirmationDialog,
  ContentUnavailableView,
  ContextMenu,
  ControlGroup,
  DatePicker,
  DisclosureGroup,
  Divider,
  Gauge,
  HStack,
  Image,
  Label,
  LabeledContent,
  Link,
  Menu,
  Picker,
  Popover,
  ProgressView,
  SecureField,
  ShareLink,
  Slider,
  Stepper,
  Text,
  TextField,
  Toggle,
  VStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonStyle,
  datePickerStyle,
  frame,
  gaugeStyle,
  padding,
  pickerStyle,
  progressViewStyle,
  tag,
  textFieldStyle,
} from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import { useState, type PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';

import { BentoCard, BentoGrid } from '@/components/bento-grid';
import { Spacing } from '@/constants/theme';

const FRUITS = ['🍎 Apple', '🍌 Banana', '🍊 Orange'];
const CHART_DATA = [
  { x: 'Mon', y: 4 },
  { x: 'Tue', y: 7 },
  { x: 'Wed', y: 5 },
  { x: 'Thu', y: 9 },
  { x: 'Fri', y: 6 },
];
const CHART_FRAME = frame({ height: 200 });

/** Real SwiftUI controls, one group per bento card. */
export function ComponentGallery() {
  return (
    <BentoGrid>
      <NotesCard />
      <ValueCards />
      <PickerCards />
      <DateColorCard />
      <TextFieldsCard />
      <ChartCards />
      <ActionCards />
      <PopUpsCard />
      <LineChartCard />
      <ContentCards />
    </BentoGrid>
  );
}

/** SwiftUI content that fills the card's width and sets its own height. */
function Native({ children }: PropsWithChildren) {
  return (
    <Host matchContents={{ vertical: true }} style={styles.fill}>
      <VStack alignment="leading" spacing={12}>
        {children}
      </VStack>
    </Host>
  );
}

/** Small SwiftUI content, centered in the card. */
function NativeCentered({ children }: PropsWithChildren) {
  return (
    <Host matchContents style={styles.center}>
      {children}
    </Host>
  );
}

function NotesCard() {
  return (
    <BentoCard title="📝 Notes" wide={6}>
      <Native>
        <Button
          label="Open notes"
          onPress={() => router.push('/notes')}
          modifiers={[buttonStyle('borderedProminent')]}
        />
      </Native>
    </BentoCard>
  );
}

function ValueCards() {
  const [isOn, setIsOn] = useState(false);
  const [level, setLevel] = useState(50);
  const [count, setCount] = useState(1);
  const percent = Math.round(level);

  return (
    <>
      <BentoCard title="💡 Switch" wide={2} narrow={1}>
        <Native>
          <Toggle label={isOn ? 'On' : 'Off'} isOn={isOn} onIsOnChange={setIsOn} />
        </Native>
      </BentoCard>
      <BentoCard title="🎯 Gauge" wide={2} narrow={1}>
        <NativeCentered>
          <Gauge
            value={level}
            min={0}
            max={100}
            currentValueLabel={<Text>{`${percent}`}</Text>}
            modifiers={[gaugeStyle('circular')]}>
            <Text>Level</Text>
          </Gauge>
        </NativeCentered>
      </BentoCard>
      <BentoCard title="⏳ Spinner" wide={2}>
        <NativeCentered>
          <ProgressView modifiers={[progressViewStyle('circular')]} />
        </NativeCentered>
      </BentoCard>
      <BentoCard title={`🎚️ Slider and progress: ${percent}`} wide={4}>
        <Native>
          <Slider
            value={level}
            min={0}
            max={100}
            onValueChange={setLevel}
            modifiers={[accessibilityLabel('Level')]}
          />
          <ProgressView value={level / 100} />
        </Native>
      </BentoCard>
      <BentoCard title="🔢 Stepper" wide={2}>
        <Native>
          <Stepper
            label={`${count}`}
            value={count}
            min={0}
            max={10}
            step={1}
            onValueChange={setCount}
          />
        </Native>
      </BentoCard>
    </>
  );
}

function PickerCards() {
  const [fruit, setFruit] = useState(FRUITS[0]);
  const [date, setDate] = useState(() => new Date());
  const options = FRUITS.map((option) => (
    <Text key={option} modifiers={[tag(option)]}>
      {option}
    </Text>
  ));

  return (
    <>
      <BentoCard title="🎡 Wheel picker" wide={2}>
        <Native>
          <Picker
            label="Wheel"
            selection={fruit}
            onSelectionChange={setFruit}
            modifiers={[pickerStyle('wheel')]}>
            {options}
          </Picker>
        </Native>
      </BentoCard>
      <BentoCard title="📅 Calendar" wide={4}>
        <Native>
          <DatePicker
            title="Calendar"
            selection={date}
            displayedComponents={['date']}
            onDateChange={setDate}
            modifiers={[datePickerStyle('graphical')]}
          />
        </Native>
      </BentoCard>
      <BentoCard title="🍱 Segmented picker" wide={4}>
        <Native>
          <Picker
            label="Segmented"
            selection={fruit}
            onSelectionChange={setFruit}
            modifiers={[pickerStyle('segmented')]}>
            {options}
          </Picker>
        </Native>
      </BentoCard>
      <BentoCard title="📋 Menu picker" wide={2}>
        <Native>
          <Picker
            label="Menu"
            selection={fruit}
            onSelectionChange={setFruit}
            modifiers={[pickerStyle('menu')]}>
            {options}
          </Picker>
        </Native>
      </BentoCard>
    </>
  );
}

function DateColorCard() {
  const [date, setDate] = useState(() => new Date());
  const [color, setColor] = useState('#0A84FF');

  return (
    <BentoCard title="🎨 Date, time and color" wide={3}>
      <Native>
        <DatePicker
          title="Date"
          selection={date}
          displayedComponents={['date']}
          onDateChange={setDate}
        />
        <DatePicker
          title="Time"
          selection={date}
          displayedComponents={['hourAndMinute']}
          onDateChange={setDate}
        />
        <ColorPicker label="Color" selection={color} onSelectionChange={setColor} />
      </Native>
    </BentoCard>
  );
}

function TextFieldsCard() {
  const rounded = [textFieldStyle('roundedBorder')];

  return (
    <BentoCard title="✏️ Text fields" wide={3}>
      <Native>
        <TextField placeholder="Text field" modifiers={rounded} />
        <TextField placeholder="Multi-line text field" axis="vertical" modifiers={rounded} />
        <SecureField placeholder="Secure field" modifiers={rounded} />
      </Native>
    </BentoCard>
  );
}

function ChartCards() {
  return (
    <>
      <BentoCard title="📊 Bar chart" wide={4}>
        <Native>
          <Chart type="bar" data={CHART_DATA} showGrid modifiers={[CHART_FRAME]} />
        </Native>
      </BentoCard>
      <BentoCard title="🥧 Pie chart" wide={2}>
        <Native>
          <Chart type="pie" data={CHART_DATA} modifiers={[CHART_FRAME]} />
        </Native>
      </BentoCard>
    </>
  );
}

function ActionCards() {
  const [last, setLast] = useState('none');

  return (
    <>
      <BentoCard title={`👆 Buttons (last action: ${last})`} wide={3}>
        <Native>
          <HStack spacing={12}>
            <Button
              label="Bordered"
              onPress={() => setLast('Bordered')}
              modifiers={[buttonStyle('bordered')]}
            />
            <Button
              label="Prominent"
              onPress={() => setLast('Prominent')}
              modifiers={[buttonStyle('borderedProminent')]}
            />
          </HStack>
          <Button
            label="Destructive"
            systemImage="trash"
            role="destructive"
            onPress={() => setLast('Destructive')}
          />
          <ControlGroup>
            <Button label="Cut" systemImage="scissors" onPress={() => setLast('Cut')} />
            <Button label="Copy" systemImage="doc.on.doc" onPress={() => setLast('Copy')} />
            <Button label="Paste" systemImage="clipboard" onPress={() => setLast('Paste')} />
          </ControlGroup>
        </Native>
      </BentoCard>
      <BentoCard title="🔗 Menus and links" wide={3}>
        <Native>
          <Menu label="Menu" systemImage="ellipsis.circle">
            <Button label="Edit" systemImage="pencil" onPress={() => setLast('Edit')} />
            <Button label="Favorite" systemImage="star" onPress={() => setLast('Favorite')} />
            <Divider />
            <Button
              label="Delete"
              systemImage="trash"
              role="destructive"
              onPress={() => setLast('Delete')}
            />
          </Menu>
          <ContextMenu>
            <ContextMenu.Trigger>
              <Text>Context menu (press and hold)</Text>
            </ContextMenu.Trigger>
            <ContextMenu.Items>
              <Button label="Like" systemImage="heart" onPress={() => setLast('Like')} />
              <Button label="Pin" systemImage="pin" onPress={() => setLast('Pin')} />
            </ContextMenu.Items>
          </ContextMenu>
          <Link label="Open expo.dev" destination="https://expo.dev" />
          <ShareLink item="https://expo.dev" />
        </Native>
      </BentoCard>
    </>
  );
}

function PopUpsCard() {
  const [alertOpen, setAlertOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <BentoCard title="💬 Pop-ups" wide={2}>
      <Native>
        <Alert title="Native alert" isPresented={alertOpen} onIsPresentedChange={setAlertOpen}>
          <Alert.Trigger>
            <Button label="Alert" onPress={() => setAlertOpen(true)} />
          </Alert.Trigger>
          <Alert.Actions>
            <Button label="OK" onPress={() => setAlertOpen(false)} />
            <Button label="Cancel" role="cancel" />
          </Alert.Actions>
          <Alert.Message>
            <Text>This is the system alert.</Text>
          </Alert.Message>
        </Alert>
        <ConfirmationDialog
          title="Choose an option"
          titleVisibility="visible"
          isPresented={dialogOpen}
          onIsPresentedChange={setDialogOpen}>
          <ConfirmationDialog.Trigger>
            <Button label="Confirmation dialog" onPress={() => setDialogOpen(true)} />
          </ConfirmationDialog.Trigger>
          <ConfirmationDialog.Actions>
            <Button label="Confirm" onPress={() => setDialogOpen(false)} />
            <Button label="Cancel" role="cancel" />
          </ConfirmationDialog.Actions>
        </ConfirmationDialog>
        <Popover isPresented={popoverOpen} onIsPresentedChange={setPopoverOpen}>
          <Popover.Trigger>
            <Button label="Popover" onPress={() => setPopoverOpen(true)} />
          </Popover.Trigger>
          <Popover.Content>
            <VStack modifiers={[padding({ all: Spacing.three })]}>
              <Text>👋 Hello from a popover!</Text>
            </VStack>
          </Popover.Content>
        </Popover>
        <BottomSheet
          fitToContents
          isPresented={sheetOpen}
          onIsPresentedChange={setSheetOpen}
          anchor={<Button label="Sheet" onPress={() => setSheetOpen(true)} />}>
          <VStack spacing={Spacing.three} modifiers={[padding({ all: Spacing.five })]}>
            <Text>🎉 Hello from a sheet!</Text>
            <Button label="Close" onPress={() => setSheetOpen(false)} />
          </VStack>
        </BottomSheet>
      </Native>
    </BentoCard>
  );
}

function LineChartCard() {
  return (
    <BentoCard title="📈 Line chart" wide={4}>
      <Native>
        <Chart type="line" data={CHART_DATA} showGrid modifiers={[CHART_FRAME]} />
      </Native>
    </BentoCard>
  );
}

function ContentCards() {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <BentoCard title="🏷️ Labels, symbols and groups" wide={4}>
        <Native>
          <Label title="Label with an icon" systemImage="star.fill" />
          <LabeledContent label="SF Symbols">
            <HStack spacing={12}>
              <Image systemName="wifi" color="#0A84FF" />
              <Image systemName="heart.fill" color="#FF375F" />
              <Image systemName="bolt.fill" color="#FF9F0A" />
            </HStack>
          </LabeledContent>
          <DisclosureGroup
            label="Expandable group"
            isExpanded={expanded}
            onIsExpandedChange={setExpanded}>
            <Text>🙈 Hidden content, now visible.</Text>
          </DisclosureGroup>
        </Native>
      </BentoCard>
      <BentoCard title="📭 Empty state" wide={2}>
        <Native>
          <ContentUnavailableView
            title="Nothing here"
            systemImage="tray"
            modifiers={[frame({ height: 160 })]}
          />
        </Native>
      </BentoCard>
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: '100%',
  },
  center: {
    alignSelf: 'center',
  },
});
