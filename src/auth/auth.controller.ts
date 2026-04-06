import { Controller, Post, Body } from '@nestjs/common'
import { AuthService } from './auth.service'
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger'
import { AuthLoginDto, AuthRegisterDto, AuthResponseDto } from './auth.dto'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: 'Login user' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  async login(@Body() body: AuthLoginDto) {
    return this.authService.login(body.email, body.password)
  }

  @Post('register')
  @ApiOperation({ summary: 'Register user' })
  @ApiResponse({ status: 201, description: 'Created user' })
  async register(@Body() body: AuthRegisterDto) {
    return this.authService.register(body.email, body.password, body.type)
  }
}