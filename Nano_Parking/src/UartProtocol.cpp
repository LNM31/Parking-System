#include "UartProtocol.h"

UartProtocol::UartProtocol(HardwareSerial &serialPort, unsigned long baudRate)
    : _serial(serialPort),
      _baudRate(baudRate),
      _rxIndex(0),
      _messageAvailable(false)
{
    _rxBuffer[0] = '\0';
    _lastMessage[0] = '\0';
}

void UartProtocol::begin() {
    _serial.begin(_baudRate);
}

void UartProtocol::update() {
    // Cat timp avem un mesaj neconsumat, NU mai citim: lasam octetii in
    // bufferul HW (64B) ca sa nu pierdem comenzi. Main-ul dreneaza la fiecare loop.
    while (!_messageAvailable && _serial.available() > 0) {
        char c = _serial.read();

        if (c == '\n' || c == '\r') {
            if (_rxIndex > 0) {
                _rxBuffer[_rxIndex] = '\0';
                strcpy(_lastMessage, _rxBuffer);
                _messageAvailable = true;
                _rxIndex = 0;
            }
        } else if (_rxIndex < UART_RX_BUFFER - 1) {
            _rxBuffer[_rxIndex++] = c;
        } else {
            // linie prea lunga -> o aruncam si resincronizam
            _rxIndex = 0;
        }
    }
}

bool UartProtocol::hasMessage() {
    return _messageAvailable;
}

const char* UartProtocol::getMessage() {
    _messageAvailable = false;
    return _lastMessage;
}

void UartProtocol::send(const char* message) {
    _serial.println(message);
}
