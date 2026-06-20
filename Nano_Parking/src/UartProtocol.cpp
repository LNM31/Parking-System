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
    while (_serial.available() > 0) {
        char c = _serial.read();

        if (c == '\n' || c == '\r') {
            if (_rxIndex == UART_MSG_LENGTH) {
                _rxBuffer[UART_MSG_LENGTH] = '\0';

                if (isValidMessage(_rxBuffer)) {
                    strcpy(_lastMessage, _rxBuffer);
                    _messageAvailable = true;
                } else {
                    send("ER");
                }
            }

            _rxIndex = 0;
            _rxBuffer[0] = '\0';
        }
        else {
            if (_rxIndex < UART_MSG_LENGTH) {
                _rxBuffer[_rxIndex] = c;
                _rxIndex++;
            } else {
                _rxIndex = 0;
                _rxBuffer[0] = '\0';
                send("ER");
            }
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
    if (isValidMessage(message)) {
        _serial.println(message);
    } else {
        _serial.println("ER");
    }
}

bool UartProtocol::isValidMessage(const char* message) {
    if (message == nullptr) {
        return false;
    }

    if (strlen(message) != UART_MSG_LENGTH) {
        return false;
    }

    return (
        strcmp(message, "EO") == 0 ||
        strcmp(message, "XO") == 0 ||
        strcmp(message, "EU") == 0 ||
        strcmp(message, "ED") == 0 ||
        strcmp(message, "XU") == 0 ||
        strcmp(message, "XD") == 0 ||
        strcmp(message, "RD") == 0 ||
        strcmp(message, "ER") == 0
    );
}