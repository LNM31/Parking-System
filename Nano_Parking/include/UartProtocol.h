#ifndef UART_PROTOCOL_H
#define UART_PROTOCOL_H

#include <Arduino.h>

// Protocol cadrat, linie ASCII terminata cu '\n':  TIP:ARG
// ex:  "BAR:EU"  "SEM:RED"  "LCD:GRANTED;4;TM06EHL"  "SE1:1"
#define UART_RX_BUFFER 40

class UartProtocol {
public:
    UartProtocol(HardwareSerial &serialPort, unsigned long baudRate = 9600);

    void begin();
    void update();                 // citeste octetii disponibili, asambleaza o linie

    bool hasMessage();
    const char* getMessage();      // intoarce linia completa (fara '\n')

    void send(const char* message);

private:
    HardwareSerial &_serial;
    unsigned long _baudRate;

    char _rxBuffer[UART_RX_BUFFER];
    char _lastMessage[UART_RX_BUFFER];

    uint8_t _rxIndex;
    bool _messageAvailable;
};

#endif
