// components/FriendlyErrorBoundary.js
import React from 'react';
import { View, Text, Pressable, Platform, DevSettings } from 'react-native';

const colors = {
  panel: '#11162A',
  border: '#1A2140',
  text: '#E6E8EF',
  subtext: '#9AA4BF',
  down: '#FF9AA2',
};

export default class FriendlyErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: null, info: null };
  }
  componentDidCatch(error, info) {
    this.setState({ err: error, info });
    // You could also log to your own in-app log store here.
    // console.log('FriendlyErrorBoundary:', error, info?.componentStack);
  }
  handleReload = () => {
    try {
      if (Platform.OS === 'web') {
        window.location.reload();
      } else if (DevSettings && DevSettings.reload) {
        DevSettings.reload();
      }
    } catch {}
  };
  render() {
    const { err, info } = this.state;
    if (!err) return this.props.children;

    return (
      <View style={{
        flex: 1,
        padding: 16,
        backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'center',
      }}>
        <View style={{
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 16,
          padding: 16,
        }}>
          <Text style={{ color: colors.down, fontWeight: '900', fontSize: 16 }}>
            Oops — CardIQ hit a snag.
          </Text>
          <Text style={{ color: colors.subtext, marginTop: 6 }}>
            The screen crashed while rendering. You can reload the app to continue.
          </Text>

          <View style={{ marginTop: 12, padding: 8, backgroundColor: '#0B0F1A', borderRadius: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Details</Text>
            <Text style={{ color: colors.subtext, marginTop: 4 }} numberOfLines={6}>
              {String(err?.message || err)}
            </Text>
          </View>

          {info?.componentStack ? (
            <View style={{ marginTop: 8, padding: 8, backgroundColor: '#0B0F1A', borderRadius: 8 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Where</Text>
              <Text style={{ color: colors.subtext, marginTop: 4 }} numberOfLines={4}>
                {info.componentStack.trim()}
              </Text>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <Pressable
              onPress={this.handleReload}
              style={{ paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>Reload App</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
}
