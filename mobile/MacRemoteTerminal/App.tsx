import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  SafeAreaView,
  Alert,
  Vibration,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface TerminalLine {
  id: number;
  text: string;
  type: 'input' | 'output' | 'error' | 'system';
}

interface ConnectionConfig {
  host: string;
  port: string;
  token: string;
}

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export default function App() {
  const [screen, setScreen] = useState<'connect' | 'terminal'>('connect');
  const [config, setConfig] = useState<ConnectionConfig>({
    host: '',
    port: '8765',
    token: '',
  });
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [hostname, setHostname] = useState('');
  const [username, setUsername] = useState('');
  const [terminalOutput, setTerminalOutput] = useState<TerminalLine[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const wsRef = useRef<WebSocket | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const lineIdRef = useRef(0);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const savedConfig = await AsyncStorage.getItem('connection_config');
      if (savedConfig) {
        setConfig(JSON.parse(savedConfig));
      }
    } catch (e) {
      console.error('Error loading config:', e);
    }
  };

  const saveConfig = async (newConfig: ConnectionConfig) => {
    try {
      await AsyncStorage.setItem('connection_config', JSON.stringify(newConfig));
    } catch (e) {
      console.error('Error saving config:', e);
    }
  };

  const addLine = useCallback((text: string, type: TerminalLine['type']) => {
    const newLine: TerminalLine = {
      id: lineIdRef.current++,
      text,
      type,
    };
    setTerminalOutput((prev) => [...prev, newLine]);
  }, []);

  const connect = async () => {
    if (!config.host || !config.token) {
      Alert.alert('Error', 'Please enter host address and authentication token');
      return;
    }

    setStatus('connecting');
    saveConfig(config);

    const wsUrl = `ws://${config.host}:${config.port}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'auth',
            token: config.token,
            cols: 80,
            rows: 24,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'auth') {
            if (data.success) {
              setStatus('connected');
              setHostname(data.hostname);
              setUsername(data.user);
              setScreen('terminal');
              setTerminalOutput([]);
              addLine(`Connected to ${data.hostname} as ${data.user}`, 'system');
              Vibration.vibrate(100);
            } else {
              setStatus('error');
              Alert.alert('Authentication Failed', data.error);
            }
          } else if (data.type === 'output') {
            const lines = data.data.split('\n');
            lines.forEach((line: string) => {
              if (line.trim()) {
                addLine(line, 'output');
              }
            });
          } else if (data.type === 'error') {
            addLine(data.error, 'error');
          } else if (data.type === 'exit') {
            addLine(`Process exited with code ${data.code}`, 'system');
          }
        } catch (e) {
          console.error('Error parsing message:', e);
        }
      };

      ws.onerror = () => {
        setStatus('error');
        Alert.alert('Connection Error', 'Failed to connect to server');
      };

      ws.onclose = () => {
        setStatus('disconnected');
        if (screen === 'terminal') {
          addLine('Connection closed', 'system');
        }
      };
    } catch (error) {
      setStatus('error');
      Alert.alert('Error', 'Failed to establish connection');
    }
  };

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('disconnected');
    setScreen('connect');
    setTerminalOutput([]);
  };

  const sendCommand = () => {
    if (!currentInput.trim() || !wsRef.current) return;

    const command = currentInput.trim();
    addLine(`$ ${command}`, 'input');

    setCommandHistory((prev) => [...prev.filter((c) => c !== command), command]);
    setHistoryIndex(-1);

    wsRef.current.send(
      JSON.stringify({
        type: 'input',
        data: command + '\n',
      })
    );

    setCurrentInput('');
    Vibration.vibrate(50);
  };

  const navigateHistory = (direction: 'up' | 'down') => {
    if (commandHistory.length === 0) return;

    let newIndex = historyIndex;
    if (direction === 'up') {
      newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex;
    } else {
      newIndex = historyIndex > 0 ? historyIndex - 1 : -1;
    }

    setHistoryIndex(newIndex);
    if (newIndex >= 0) {
      setCurrentInput(commandHistory[commandHistory.length - 1 - newIndex]);
    } else {
      setCurrentInput('');
    }
  };

  const sendSpecialKey = (key: string) => {
    if (!wsRef.current) return;

    let data = '';
    switch (key) {
      case 'Tab':
        data = '\t';
        break;
      case 'Ctrl+C':
        data = '\x03';
        break;
      case 'Ctrl+D':
        data = '\x04';
        break;
      case 'Ctrl+Z':
        data = '\x1a';
        break;
      case 'Ctrl+L':
        data = '\x0c';
        setTerminalOutput([]);
        break;
      case 'Up':
        navigateHistory('up');
        return;
      case 'Down':
        navigateHistory('down');
        return;
      default:
        return;
    }

    wsRef.current.send(JSON.stringify({ type: 'input', data }));
    Vibration.vibrate(30);
  };

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [terminalOutput]);

  if (screen === 'connect') {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
        <View style={styles.connectContainer}>
          <Text style={styles.title}>Mac Remote Terminal</Text>
          <Text style={styles.subtitle}>Connect to your Mac from anywhere</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Server Address</Text>
            <TextInput
              style={styles.input}
              value={config.host}
              onChangeText={(text) => setConfig({ ...config, host: text })}
              placeholder="192.168.1.x or hostname"
              placeholderTextColor="#666"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Port</Text>
            <TextInput
              style={styles.input}
              value={config.port}
              onChangeText={(text) => setConfig({ ...config, port: text })}
              placeholder="8765"
              placeholderTextColor="#666"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Authentication Token</Text>
            <TextInput
              style={styles.input}
              value={config.token}
              onChangeText={(text) => setConfig({ ...config, token: text })}
              placeholder="Paste token from server"
              placeholderTextColor="#666"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[
              styles.connectButton,
              status === 'connecting' && styles.connectButtonDisabled,
            ]}
            onPress={connect}
            disabled={status === 'connecting'}
          >
            <Text style={styles.connectButtonText}>
              {status === 'connecting' ? 'Connecting...' : 'Connect'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.helpText}>
            Run the server on your Mac first:{'\n'}
            cd server && npm start
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />

      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: status === 'connected' ? '#4ade80' : '#ef4444' },
            ]}
          />
          <Text style={styles.headerText}>
            {username}@{hostname}
          </Text>
        </View>
        <TouchableOpacity style={styles.disconnectButton} onPress={disconnect}>
          <Text style={styles.disconnectText}>Disconnect</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.terminalContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.terminal}
          contentContainerStyle={styles.terminalContent}
          showsVerticalScrollIndicator={true}
        >
          {terminalOutput.map((line) => (
            <Text
              key={line.id}
              style={[
                styles.terminalLine,
                line.type === 'input' && styles.terminalInput,
                line.type === 'error' && styles.terminalError,
                line.type === 'system' && styles.terminalSystem,
              ]}
            >
              {line.text}
            </Text>
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          style={styles.specialKeys}
          showsHorizontalScrollIndicator={false}
        >
          {['Tab', 'Ctrl+C', 'Ctrl+D', 'Ctrl+Z', 'Ctrl+L', 'Up', 'Down'].map((key) => (
            <TouchableOpacity
              key={key}
              style={styles.specialKey}
              onPress={() => sendSpecialKey(key)}
            >
              <Text style={styles.specialKeyText}>{key}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.inputContainer}>
          <Text style={styles.prompt}>$</Text>
          <TextInput
            ref={inputRef}
            style={styles.commandInput}
            value={currentInput}
            onChangeText={setCurrentInput}
            onSubmitEditing={sendCommand}
            placeholder="Enter command..."
            placeholderTextColor="#666"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            blurOnSubmit={false}
          />
          <TouchableOpacity style={styles.sendButton} onPress={sendCommand}>
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  connectContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    marginBottom: 40,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: '#888',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  connectButton: {
    backgroundColor: '#4ade80',
    borderRadius: 12,
    padding: 18,
    marginTop: 20,
  },
  connectButtonDisabled: {
    backgroundColor: '#666',
  },
  connectButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a2e',
    textAlign: 'center',
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 30,
    lineHeight: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#16213e',
    borderBottomWidth: 1,
    borderBottomColor: '#0f3460',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  headerText: {
    fontSize: 14,
    color: '#4ade80',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  disconnectButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  disconnectText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: 'bold',
  },
  terminalContainer: {
    flex: 1,
  },
  terminal: {
    flex: 1,
    backgroundColor: '#0a0a15',
  },
  terminalContent: {
    padding: 12,
    paddingBottom: 20,
  },
  terminalLine: {
    fontSize: 13,
    color: '#e0e0e0',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 20,
  },
  terminalInput: {
    color: '#4ade80',
  },
  terminalError: {
    color: '#ef4444',
  },
  terminalSystem: {
    color: '#60a5fa',
    fontStyle: 'italic',
  },
  specialKeys: {
    backgroundColor: '#16213e',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: '#0f3460',
  },
  specialKey: {
    backgroundColor: '#0f3460',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  specialKeyText: {
    fontSize: 12,
    color: '#888',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#0f3460',
  },
  prompt: {
    fontSize: 16,
    color: '#4ade80',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginRight: 8,
  },
  commandInput: {
    flex: 1,
    backgroundColor: '#0a0a15',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#fff',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  sendButton: {
    backgroundColor: '#4ade80',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginLeft: 8,
  },
  sendButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1a1a2e',
  },
});
