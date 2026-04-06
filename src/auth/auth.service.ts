import { Injectable, UnauthorizedException } from '@nestjs/common'
import { DriversService } from '../drivers/drivers.service'
import { PassengersService } from '../passengers/passengers.service'
import * as bcrypt from 'bcrypt'
import { JwtService } from '@nestjs/jwt'

@Injectable()
export class AuthService {
  constructor(
    private driversService: DriversService,
    private passengersService: PassengersService,
    private jwtService: JwtService,
  ) {}

  async login(email: string, password: string) {
    let user: any = await this.driversService.findByEmail(email)
    let type: "driver" | "passenger" = 'driver'

    if (!user) {
      user = await this.passengersService.findByEmail(email)
      type = 'passenger'
    }

    if (!user) throw new UnauthorizedException('User not found')

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) throw new UnauthorizedException('Wrong password')

    const payload = { sub: user.id, email: user.email, type }

    return {
      access_token: this.jwtService.sign(payload),
    }
  }

   async register(
    email: string,
    password: string,
    type: 'driver' | 'passenger',
  ) {
    const hashedPassword = await bcrypt.hash(password, 10)

    if (type === 'driver') {
      return this.driversService.create({ email, password: hashedPassword, phoneNumber: '' })
    } else {
      return this.passengersService.create({ email, password: hashedPassword, phoneNumber: ''})
    }
  }
}