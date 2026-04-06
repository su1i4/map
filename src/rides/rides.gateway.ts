import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RidesService } from './rides.service';
import { CreateRideDto } from './create-ride.dto';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/rides',
})
export class RidesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  // Хранит соответствие driverId -> socketId
  private driverSockets = new Map<number, string>();
  // Хранит соответствие passengerId -> socketId
  private passengerSockets = new Map<number, string>();

  constructor(private readonly ridesService: RidesService) {}

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    // Очищаем из обеих карт при дисконнекте
    for (const [driverId, socketId] of this.driverSockets) {
      if (socketId === client.id) {
        this.driverSockets.delete(driverId);
        console.log(`Driver ${driverId} disconnected`);
      }
    }
    for (const [passengerId, socketId] of this.passengerSockets) {
      if (socketId === client.id) {
        this.passengerSockets.delete(passengerId);
        console.log(`Passenger ${passengerId} disconnected`);
      }
    }
  }

  // ─── Регистрация ──────────────────────────────────────────

  @SubscribeMessage('driver:register')
  handleDriverRegister(
    @MessageBody() data: { driverId: number },
    @ConnectedSocket() client: Socket,
  ) {
    this.driverSockets.set(data.driverId, client.id);
    client.join(`driver:${data.driverId}`);
    console.log(`Driver ${data.driverId} registered → socket ${client.id}`);
    return { status: 'registered', role: 'driver' };
  }

  @SubscribeMessage('passenger:register')
  handlePassengerRegister(
    @MessageBody() data: { passengerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    this.passengerSockets.set(data.passengerId, client.id);
    client.join(`passenger:${data.passengerId}`);
    console.log(`Passenger ${data.passengerId} registered → socket ${client.id}`);
    return { status: 'registered', role: 'passenger' };
  }

  // ─── Заказ поездки ────────────────────────────────────────

  @SubscribeMessage('ride:request')
  async handleRideRequest(
    @MessageBody() dto: CreateRideDto,
    @ConnectedSocket() client: Socket,
  ) {
    // 1. Создаём поездку в БД
    const ride = await this.ridesService.create(dto);

    // 2. Уведомляем водителя что к нему едет заказ
    this.server.to(`driver:${dto.driverId}`).emit('ride:incoming', {
      rideId: ride.id,
      passenger: ride.passenger,
      startLocation: ride.startLocation,
      endLocation: ride.endLocation,
      distanceKm: ride.distanceKm,
      price: ride.price,
    });

    // 3. Подтверждаем пассажиру что заказ принят
    client.emit('ride:confirmed', {
      rideId: ride.id,
      driver: ride.driver,
      status: ride.status,
      price: ride.price,
    });

    return ride;
  }

  // ─── Водитель принял заказ ────────────────────────────────

  @SubscribeMessage('ride:accept')
  async handleRideAccept(
    @MessageBody() data: { rideId: number; driverId: number },
  ) {
    const ride = await this.ridesService.findOne(data.rideId);
    if (!ride) return { error: 'Ride not found' };

    // Уведомляем пассажира что водитель едет
    this.server.to(`passenger:${ride.passenger.id}`).emit('ride:driver_accepted', {
      rideId: ride.id,
      driver: ride.driver,
      status: ride.status,
    });

    return { status: 'accepted' };
  }

  // ─── Обновление геолокации водителя ──────────────────────

  @SubscribeMessage('driver:location')
  async handleDriverLocation(
    @MessageBody() data: { driverId: number; rideId: number; lat: number; lng: number },
  ) {
    const ride = await this.ridesService.findOne(data.rideId);
    if (!ride) return;

    // Отправляем координаты пассажиру в реальном времени
    this.server.to(`passenger:${ride.passenger.id}`).emit('driver:location_update', {
      lat: data.lat,
      lng: data.lng,
      driverId: data.driverId,
    });
  }

  // ─── Завершение поездки ───────────────────────────────────

  @SubscribeMessage('ride:complete')
  async handleRideComplete(
    @MessageBody() data: { rideId: number },
  ) {
    const ride = await this.ridesService.completeRide(data.rideId);

    // Уведомляем обе стороны
    this.server.to(`passenger:${ride.passenger.id}`).emit('ride:completed', {
      rideId: ride.id,
      price: ride.price,
      status: ride.status,
    });

    this.server.to(`driver:${ride.driver.id}`).emit('ride:completed', {
      rideId: ride.id,
      price: ride.price,
      status: ride.status,
    });

    return ride;
  }

  // ─── Отмена поездки ───────────────────────────────────────

  @SubscribeMessage('ride:cancel')
  async handleRideCancel(
    @MessageBody() data: { rideId: number; cancelledBy: 'driver' | 'passenger' },
  ) {
    const ride = await this.ridesService.cancelRide(data.rideId, data.cancelledBy);

    const notifyId =
      data.cancelledBy === 'driver'
        ? `passenger:${ride.passenger.id}`
        : `driver:${ride.driver.id}`;

    this.server.to(notifyId).emit('ride:cancelled', {
      rideId: ride.id,
      cancelledBy: data.cancelledBy,
      status: ride.status,
    });

    return { status: 'cancelled' };
  }
}