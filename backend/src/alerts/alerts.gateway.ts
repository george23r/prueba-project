import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*', // Configure appropriately for production
  },
  namespace: '/alerts',
})
export class AlertsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AlertsGateway.name);
  private userSockets: Map<string, Set<string>> = new Map(); // userId -> Set of socket ids

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    
    // Remove socket from userSockets
    for (const [userId, sockets] of this.userSockets.entries()) {
      if (sockets.has(client.id)) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        }
        break;
      }
    }
  }

  @SubscribeMessage('authenticate')
  handleAuthenticate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: string },
  ) {
    const { userId } = data;
    
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)?.add(client.id);
    
    // Join user to a private room
    client.join(`user:${userId}`);
    
    this.logger.log(`User ${userId} authenticated on socket ${client.id}`);
    return { event: 'authenticated', data: { success: true } };
  }

  @SubscribeMessage('subscribe_company')
  handleSubscribeCompany(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { companyId: string },
  ) {
    client.join(`company:${data.companyId}`);
    this.logger.log(`Socket ${client.id} subscribed to company ${data.companyId}`);
    return { event: 'subscribed', data: { companyId: data.companyId } };
  }

  @SubscribeMessage('unsubscribe_company')
  handleUnsubscribeCompany(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { companyId: string },
  ) {
    client.leave(`company:${data.companyId}`);
    this.logger.log(`Socket ${client.id} unsubscribed from company ${data.companyId}`);
    return { event: 'unsubscribed', data: { companyId: data.companyId } };
  }

  /**
   * Send alert to a specific user
   */
  sendAlertToUser(userId: string, alert: any) {
    this.server.to(`user:${userId}`).emit('new_alert', alert);
    this.logger.log(`Alert sent to user ${userId}: ${alert.title}`);
  }

  /**
   * Send alert to all users subscribed to a company
   */
  sendAlertToCompany(companyId: string, alert: any) {
    this.server.to(`company:${companyId}`).emit('new_alert', alert);
    this.logger.log(`Alert sent to company ${companyId}: ${alert.title}`);
  }

  /**
   * Send notification to a specific user
   */
  sendNotificationToUser(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification', notification);
  }

  /**
   * Broadcast to all connected clients
   */
  broadcast(message: string, data: any) {
    this.server.emit(message, data);
  }

  /**
   * Get number of connected clients
   */
  getConnectionCount(): number {
    return this.server?.sockets?.sockets?.size || 0;
  }

  /**
   * Get number of authenticated users
   */
  getAuthenticatedUserCount(): number {
    return this.userSockets.size;
  }
}
