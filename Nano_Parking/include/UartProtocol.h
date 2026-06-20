#ifndef UART_PROTOCOL_H
#define UART_PROTOCOL_H

#include <Arduino.h>

#define UART_MSG_LENGTH 2

class UartProtocol {
public:
    UartProtocol(HardwareSerial &serialPort, unsigned long baudRate = 9600);

    void begin();
    void update();

    bool hasMessage();
    const char* getMessage();

    void send(const char* message);

private:
    HardwareSerial &_serial;
    unsigned long _baudRate;

    char _rxBuffer[UART_MSG_LENGTH + 1];
    char _lastMessage[UART_MSG_LENGTH + 1];

    uint8_t _rxIndex;
    bool _messageAvailable;

    bool isValidMessage(const char* message);
};

#endif